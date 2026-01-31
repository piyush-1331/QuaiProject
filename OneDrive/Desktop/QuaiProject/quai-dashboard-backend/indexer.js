// indexer.js
require('dotenv').config();
const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');

// --- Configuration ---
const QUAI_RPC_URL = 'https://rpc.quai.network/cyprus1';
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// --- Helper Functions ---
const hexToInt = (hex) => parseInt(hex, 16);

// 1. Fetch the latest block number from the network
async function getNetworkBlockHeight() {
  try {
    const response = await axios.post(QUAI_RPC_URL, {
      jsonrpc: '2.0',
      method: 'quai_blockNumber',
      params: [],
      id: 1
    });
    return response.data.result; // Returns Hex
  } catch (error) {
    console.error('⚠️ Error fetching network height:', error.message);
    return null;
  }
}

// 2. Fetch full block details using the block number
async function fetchBlockData(blockNumberHex) {
  try {
    const response = await axios.post(QUAI_RPC_URL, {
      jsonrpc: '2.0',
      method: 'quai_getBlockByNumber',
      params: [blockNumberHex, true], // true = include full transaction objects
      id: 1
    });
    return response.data.result;
  } catch (error) {
    console.error(`⚠️ Error fetching block ${blockNumberHex}:`, error.message);
    return null;
  }
}

// REPLACE your existing runIndexer function with this:

async function runIndexer() {
  console.log("--- 🔍 Scanning Quai Network (Cyprus1) ---");
  
  // A. Get Latest Block Height
  const latestBlockHex = await getNetworkBlockHeight();
  if (!latestBlockHex) {
    console.log("⚠️ Could not fetch block height.");
    return;
  }

  const currentHeight = hexToInt(latestBlockHex);
  console.log(`📡 Current Network Height: ${currentHeight}`);

  // B. Fetch Block Data
  const blockData = await fetchBlockData(latestBlockHex);
  
  // --- DEBUGGING START ---
  // If we get data, let's check if 'timestamp' exists
  if (blockData) {
    // console.log("🔍 Sample Block Data:", JSON.stringify(blockData, null, 2)); 
    
    // SAFETY CHECK: Handle missing timestamp
    let safeTimestamp;
    
    // Check if timestamp exists directly OR inside a header property
    const rawTimestamp = blockData.timestamp || (blockData.header ? blockData.header.timestamp : null);

    if (!rawTimestamp) {
      console.warn(`⚠️ Warning: No timestamp found in block #${currentHeight}. Using current time.`);
      safeTimestamp = new Date().toISOString();
    } else {
      // Convert Hex to Date safely
      const tsNumber = hexToInt(rawTimestamp);
      if (isNaN(tsNumber)) {
         safeTimestamp = new Date().toISOString(); // Fallback if conversion fails
      } else {
         safeTimestamp = new Date(tsNumber * 1000).toISOString();
      }
    }

    // C. Insert into Supabase
    const { error } = await supabase
      .from('blocks')
      .upsert({
        block_number: hexToInt(blockData.number || blockData.header.number), // Handle nested number too
        block_hash: blockData.hash || blockData.header.hash,
        parent_hash: blockData.parentHash || (blockData.header ? blockData.header.parentHash : null),
        miner: blockData.miner || (blockData.header ? blockData.header.coinbase : '0x0'), // Sometimes called 'coinbase'
        timestamp: safeTimestamp, 
        tx_count: blockData.transactions ? blockData.transactions.length : 0,
        gas_used: hexToInt(blockData.gasUsed || (blockData.header ? blockData.header.gasUsed : '0x0')),
        gas_limit: hexToInt(blockData.gasLimit || (blockData.header ? blockData.header.gasLimit : '0x0')),
        zone: 'cyprus1'
      }, { onConflict: 'block_hash' });

    if (error) {
      console.error('❌ Supabase Error:', error.message);
    } else {
      console.log(`✅ Indexed Block #${currentHeight} | Timestamp: ${safeTimestamp}`);
    }
  } else {
    console.log("⚠️ Fetch returned no block data.");
  }
}
// Run immediately, then every 5 seconds
runIndexer();
setInterval(runIndexer, 5000);