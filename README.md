# Blockchain-Based Secure University Academic Records Management and Credential Verification System

A full-stack decentralized application (dApp) for issuing, managing, and verifying tamper-proof university academic records and credentials using **Ethereum smart contracts**, **IPFS**, and **SHA-256 cryptographic hashing**.

> **University Final-Year Blockchain Project**

---

## Architecture Overview

```
┌───────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite)                       │
│  Tailwind CSS │ ethers.js v6 │ MetaMask │ Web Crypto SHA-256         │
│  Pages: Home, Login, Student/Faculty/Admin Dashboard, Issue, Verify  │
└───────────────┬─────────────────────────────────┬─────────────────────┘
                │ REST API (JWT)                  │ Direct RPC (MetaMask)
                ▼                                 ▼
┌───────────────────────────┐    ┌──────────────────────────────────────┐
│   BACKEND (Express.js)    │    │     ETHEREUM BLOCKCHAIN (Hardhat)    │
│   MongoDB + Mongoose      │    │                                      │
│   JWT Auth + bcryptjs     │    │  UniversityRegistry.sol (Roles)      │
│   QR Code Generation      │    │  AcademicRecordRegistry.sol (Records)│
│   Server-side SHA-256     │    │  CredentialRegistry.sol (Credentials)│
│   Rate Limiting + CORS    │    │  OpenZeppelin AccessControl v5       │
└───────────────────────────┘    └──────────────────────────────────────┘
```

**Key Design Principle:** No personal data or PDF files are stored on-chain. Only cryptographic SHA-256 hashes, IPFS CIDs, and approval status transitions live on the blockchain.

---

## Project Structure

```
SEC Project/
├── blockchain/                     # Hardhat + Solidity smart contracts
│   ├── contracts/
│   │   ├── UniversityRegistry.sol        # Role management (Admin, Faculty, Dept, Student)
│   │   ├── AcademicRecordRegistry.sol    # Multi-stage record approval workflow
│   │   └── CredentialRegistry.sol        # Credential issuance, verification, revocation
│   ├── scripts/
│   │   └── deploy.js                     # Deployment script for all 3 contracts
│   ├── test/
│   │   └── contracts.test.js             # Contract role and workflow tests
│   ├── hardhat.config.js
│   └── package.json
│
├── backend/                        # Node.js + Express REST API
│   ├── config/
│   │   ├── db.js                         # MongoDB connection
│   │   └── blockchain.js                 # Ethers.js provider + on-chain verification
│   ├── controllers/                       # Shared authentication, record, credential and chain helpers
│   ├── abi/                               # Backend contract interfaces
│   ├── models/
│   │   ├── User.js                       # User with role-based access
│   │   ├── Student.js                    # Student profile
│   │   ├── AcademicRecord.js             # Courses array, CGPA, status workflow
│   │   ├── Credential.js                 # Issued credential metadata + QR
│   │   └── AuditLog.js                   # Immutable activity trail
│   ├── middleware/
│   │   ├── auth.js                       # JWT protect + role authorize
│   │   ├── validate.js                   # express-validator middleware
│   │   └── errorHandler.js               # Global error handler
│   ├── routes/
│   │   ├── auth.js                       # /api/auth (register, login, me)
│   │   ├── records.js                    # /api/records (CRUD + approve/finalize)
│   │   ├── credentials.js               # /api/credentials (issue, verify, verify-file, revoke)
│   │   ├── blockchain.js                # /api/blockchain (contract info, tx details)
│   │   ├── audit.js                     # /api/audit-logs
│   │   └── students.js                  # /api/students
│   ├── server.js                         # Express entry point
│   ├── .env.example
│   └── package.json
│
├── frontend/                       # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx                # Nav with ConnectWallet button
│   │   │   ├── CredentialCard.jsx        # Credential display with QR toggle
│   │   │   ├── ProtectedRoute.jsx        # Role-based route guard
│   │   │   └── TransactionStatus.jsx     # MetaMask tx state display
│   │   ├── context/
│   │   │   ├── AuthContext.jsx           # JWT auth state management
│   │   │   └── WalletContext.jsx         # MetaMask/ethers wallet state
│   │   ├── pages/
│   │   │   ├── Home.jsx                  # Landing page with workflow overview
│   │   │   ├── Login.jsx                 # Login + Registration form
│   │   │   ├── StudentDashboard.jsx      # View records, credentials, QR share
│   │   │   ├── FacultyDashboard.jsx      # Enter marks/results, submit records
│   │   │   ├── AdminDashboard.jsx        # Approve/finalize records, manage credentials
│   │   │   ├── IssueCredential.jsx       # Upload PDF → SHA-256 → IPFS → MetaMask tx
│   │   │   ├── VerifyCredential.jsx      # Public: verify by ID or upload PDF
│   │   │   └── AuditLog.jsx             # View system audit trail
│   │   ├── utils/
│   │   │   ├── api.js                    # Fetch wrapper + Etherscan link helper
│   │   │   ├── contract.js               # MetaMask-connected contract instances
│   │   │   ├── hash.js                   # Web Crypto SHA-256
│   │   │   └── crypto.js                 # IPFS upload and file utils
│   │   ├── abi/                           # Frontend contract interfaces
│   │   ├── App.jsx                       # Router + context providers
│   │   ├── main.jsx                      # React entry point
│   │   └── index.css                     # Tailwind directives + custom classes
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example
│   └── package.json
│
└── README.md                       # This file
```

---

## Smart Contracts

| Contract | Purpose | Key Functions |
|----------|---------|---------------|
| **UniversityRegistry** | OpenZeppelin `AccessControl` role management | `registerUniversity()`, `registerFaculty()`, `registerDepartment()`, `registerStudent()` |
| **AcademicRecordRegistry** | Multi-stage academic record workflow | `createRecord()` (Faculty), `approveRecord()` (Dept), `finalizeRecord()` (Admin) |
| **CredentialRegistry** | Credential issuance with duplicate prevention | `issueCredential()`, `verifyCredential()`, `verifyDocumentHash()`, `revokeCredential()` |

### Role Hierarchy
- `DEFAULT_ADMIN_ROLE` → Contract deployer (superadmin)
- `UNIVERSITY_ADMIN_ROLE` → Approve/finalize records, issue credentials, register actors
- `FACULTY_ROLE` → Create academic records
- `DEPARTMENT_ROLE` → Approve academic records
- `STUDENT_ROLE` → View own records

### Test Coverage (20 Tests)
- Role enforcement (faculty cannot issue credentials, student cannot approve)
- Duplicate credential ID rejection
- Duplicate document hash rejection
- Valid credential verification
- Revoked credential rejection + double-revoke prevention
- Expiry handling (valid before, invalid after)
- Approval workflow status transitions (Created → Approved → Finalized)

---

## Prerequisites

- **Node.js** ≥ 18 and npm
- **MongoDB** (local instance or MongoDB Atlas)
- **MetaMask** browser extension (for blockchain transactions)
- **Git** (optional)

---

## Setup Instructions

### 1. Clone / Navigate to Project

```bash
cd "SEC Project"
```

### 2. Blockchain Setup

```bash
cd blockchain
npm install
npx hardhat compile
npx hardhat test          # Should show 20 passing tests
```

**Start a local Hardhat node (Terminal 1):**
```bash
npx hardhat node
```

**Deploy contracts (Terminal 2):**
```bash
npx hardhat run scripts/deploy.js --network localhost
```

This will print the deployed contract addresses and save them to `blockchain/deployments.json`.

### 3. Backend Setup

```bash
cd backend
npm install
```

**Create `.env` from example only if one does not already exist:**
```bash
Copy-Item .env.example .env
```

**Edit `.env` with your values:**
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/university_credentials
JWT_SECRET=your_long_random_secret_here
JWT_EXPIRES_IN=7d
ADMIN_SETUP_TOKEN=your_one_time_admin_setup_token
RPC_URL=http://127.0.0.1:8545
UNIVERSITY_CONTRACT_ADDRESS=       # From deployment output
RECORD_CONTRACT_ADDRESS=           # From deployment output
CREDENTIAL_CONTRACT_ADDRESS=       # From deployment output
CLIENT_URL=http://localhost:5173
ETHERSCAN_BASE_URL=https://sepolia.etherscan.io
PINATA_API_KEY=your_pinata_api_key
PINATA_SECRET_KEY=your_pinata_secret_key
```

> **Note:** If you leave the contract address fields empty, the backend will auto-detect them from `blockchain/deployments.json`.
> Keep Pinata credentials in the backend `.env`; do not put secrets in `VITE_` variables. Public registration creates student users. Bootstrap the first admin using `ADMIN_SETUP_TOKEN`.

**Start the backend (Terminal 2, after deploying):**
```bash
node server.js
```

**Verify with curl:**
```bash
# Health check
curl http://localhost:5000/api/health

# Register the first admin (use the configured ADMIN_SETUP_TOKEN)
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Admin User\",\"email\":\"admin@uni.edu\",\"password\":\"change-this-password\",\"role\":\"admin\",\"setupToken\":\"your_one_time_admin_setup_token\"}"

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@uni.edu\",\"password\":\"admin123\"}"

# Public credential verification (no auth required)
curl http://localhost:5000/api/credentials/verify/CRED-001
```

### 4. Frontend Setup

```bash
cd frontend
npm install
```

**Create `.env` from example only if one does not already exist:**
```bash
Copy-Item .env.example .env
```

Copy the `CredentialRegistry` and `AcademicRecordRegistry` addresses printed by deployment into `VITE_CREDENTIAL_CONTRACT_ADDRESS` and `VITE_RECORD_CONTRACT_ADDRESS` in `frontend/.env`.

**Start dev server (Terminal 3):**
```bash
npm run dev
```

**Production build test:**
```bash
npm run build
```

Open **http://localhost:5173** in your browser.

---

## Full User Workflow

### Step 1: Faculty Enters Results
1. Register as a **faculty** user and log in.
2. Navigate to **Faculty Portal**.
3. Enter student ID, semester, course codes, grades, and credit hours.
4. CGPA is auto-calculated.
5. Optionally check "Anchor hash on-chain" to sign with MetaMask.
6. Submit → Record created in **Draft** status.

### Step 2: Department Approves Record
1. Log in as a **department** or **admin** user.
2. Navigate to the role dashboard.
3. Find the draft record in the approval queue.
4. Click **Approve** → Record status becomes **Approved**.

### Step 3: University Admin Finalizes Record
1. Login as an **admin** user.
2. Navigate to **Admin Portal**.
3. Find the approved record and click **Finalize** → Status becomes **Finalized**.

### Step 4: Admin Issues Verifiable Credential
1. Navigate to **Issue Credential** page.
2. Fill in Credential ID, Student ID, and Credential Type.
3. **Upload PDF certificate** → SHA-256 hash is computed instantly in the browser via Web Crypto API.
4. PDF is uploaded to **IPFS via Pinata** using backend-only API credentials.
5. Click **Issue Credential on Blockchain** → MetaMask opens for transaction signature.
6. After block confirmation, metadata + QR code are saved to the backend database.

### Step 5: Verifier Scans QR Code → Verification Succeeds ✅
1. Open the **Verify** page (public, no login required).
2. Scan the credential's QR code or enter the Credential ID.
3. System checks both the MongoDB registry and the on-chain smart contract.
4. Displays **VALID** status with issuer address, issue date, IPFS CID, and Etherscan transaction link.

### Step 6: Modified PDF → Verification Fails ❌
1. Upload a **modified PDF** (even 1 byte changed) on the Verify page.
2. Server computes SHA-256 of the uploaded file.
3. Compares with the stored blockchain hash → **Mismatch detected**.
4. Displays **TAMPERED** status with both computed and expected hashes.

### Step 7: Revoked Credential → Verification Shows REVOKED 🚫
1. Admin clicks **Revoke** on a credential, provides a reason.
2. Revocation is recorded on-chain via MetaMask and in the database.
3. Any subsequent verification shows **REVOKED** status with the reason.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Register new user |
| POST | `/api/auth/login` | None | Login, get JWT |
| GET | `/api/auth/me` | JWT | Get current user profile |
| POST | `/api/records` | Faculty | Create academic record |
| PATCH | `/api/records/:id/approve` | Department | Approve a draft record |
| PATCH | `/api/records/:id/finalize` | Admin | Finalize an approved record |
| GET | `/api/records/student/:studentId` | JWT | Get records by student |
| POST | `/api/credentials/issue` | Admin | Save issued credential metadata |
| GET | `/api/credentials/verify/:id` | **None** | Public credential verification |
| POST | `/api/credentials/verify-file` | **None** | Public PDF hash verification |
| POST | `/api/ipfs/upload` | Admin | Upload PDF to Pinata without exposing credentials |
| POST | `/api/credentials/:id/revoke` | Admin | Revoke a credential |
| GET | `/api/blockchain/contracts` | None | Get contract addresses + ABIs |
| GET | `/api/blockchain/tx/:hash` | None | Get transaction details |
| GET | `/api/audit-logs` | None | Read audit trail |

---

## MetaMask Configuration for Local Development

Add the Hardhat local network to MetaMask:
- **Network Name:** Hardhat Local
- **RPC URL:** `http://127.0.0.1:8545`
- **Chain ID:** `31337`
- **Currency Symbol:** ETH

Import a Hardhat test account private key (printed when you run `npx hardhat node`) into MetaMask for signing transactions locally.

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Smart Contracts | Solidity 0.8.20, OpenZeppelin Contracts v5 |
| Blockchain Dev | Hardhat, ethers.js v6 |
| Backend | Node.js, Express.js, Mongoose, JWT, bcryptjs |
| Database | MongoDB |
| Frontend | React 18, Vite, Tailwind CSS, react-router-dom v6 |
| Wallet | MetaMask (ethers BrowserProvider) |
| Hashing | SHA-256 (Web Crypto API in browser, Node crypto on server) |
| IPFS | Pinata (server-side API credentials) |
| QR Codes | qrcode.react (frontend), qrcode (backend) |

---

## Security Considerations

- **No PII on-chain:** Only hashes and metadata are stored in smart contracts.
- **No hardcoded private keys:** All secrets read from `.env` files.
- **Role-based access control:** OpenZeppelin AccessControl on-chain + JWT middleware off-chain.
- **Gas-efficient contracts:** No unbounded loops in state-changing functions.
- **Input validation:** express-validator on all API endpoints.
- **Rate limiting:** 300 requests per 15 minutes per IP.
- **CORS:** Configured to allow only the frontend origin.
- **Helmet:** Security headers for the Express server.

---

## License

This project is developed as a university final-year project for educational purposes.
