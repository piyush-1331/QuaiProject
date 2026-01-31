# Quai Dashboard Project

A full-stack application that indexes blocks from the Quai Network (Cyprus1) and displays them in a real-time dashboard.

## Project Structure

- **`quai-dashboard-backend/`**: A Node.js indexer that polls the Quai Network RPC and stores block data into a Supabase database.
- **`quai-dashboard-ui/`**: A Next.js (App Router) frontend that fetches and displays the indexed block data from Supabase.

## Tech Stack

- **Frontend**: Next.js, React, Tailwind CSS
- **Backend**: Node.js, Axios (for RPC calls)
- **Database**: Supabase (PostgreSQL)
- **Blockchain**: Quai Network (Cyprus1)

## Getting Started

### 1. Prerequisites
- Node.js (v18+)
- A Supabase project with a `blocks` table created.

### 2. Setup
Both directories contain their own `.env` files with the necessary Supabase credentials. Ensure these are correct if you are using a different instance.

### 3. Running the Project

#### Start the Backend (Indexer)
The indexer must be running to fetch new blocks.
```bash
cd quai-dashboard-backend
npm install
node indexer.js
```

#### Start the Frontend (UI)
The UI displays the data stored by the indexer.
```bash
cd quai-dashboard-ui
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to view the dashboard.

## Database Schema
The indexer expects a `blocks` table in Supabase with the following columns:
- `block_number` (bigint)
- `block_hash` (text, primary key)
- `parent_hash` (text)
- `miner` (text)
- `timestamp` (timestamptz)
- `tx_count` (int)
- `gas_used` (bigint)
- `gas_limit` (bigint)
- `zone` (text)
