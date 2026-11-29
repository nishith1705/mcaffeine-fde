# Purchase Order Management System — PEP Brands FDE Assignment



## Candidate details

- **Name:** CHALAKAPALLI SAI NISHITH
- **Admission number:** 23JE0257
- **Assignment:** PEP Brands / mCaffeine Forward Deployed Engineer Technical Assignment
- **Live frontend:** https://mcaffeine-fde-frontend.onrender.com/
- **Backend service:** https://mcaffeine-fde-api.onrender.com
- **Backend health endpoint:** https://mcaffeine-fde-api.onrender.com/health
- **GitHub repository:** https://github.com/nishith1705/mcaffeine-fde

## 1. Project overview

This project is a web-based Purchase Order (PO) Management System intended to replace a manual inbox-and-spreadsheet process. It provides authenticated access for creators and approvers, a server-enforced PO workflow, digital-PDF text extraction, validation of PO totals, duplicate PO checks, and approval/rejection actions.

The application is built with a React frontend, a Node.js/Express backend, and MongoDB Atlas as the hosted database. The frontend and backend are deployed on Render.

## 2. Technology stack

- **Frontend:** React, Vite, JavaScript, CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas with Mongoose
- **Authentication:** JSON Web Tokens (JWT)
- **Password hashing:** bcryptjs
- **PDF processing:** pdf-parse
- **PDF upload handling:** Multer (memory storage)
- **Hosting:** Render (frontend static site and backend web service)

## 3. Test accounts

The following seeded accounts are provided for evaluation. Change these credentials if they are not the credentials currently seeded in the deployed database.

| Username | Role | Password |
|---|---|---|
| `creator1` | Creator | `Creator@123` |
| `creator2` | Creator | `Creator@456` |
| `approver1` | Approver | `Approver@123` |
| `lead1` | Creator + Approver | `Lead@123` |

`creator2` can be used to verify that one creator cannot access another creator's POs. `lead1` is intended to exercise the rule that a user must not approve their own PO.

## 4. Main functionality

### Authentication and authorization
- Users log in with a username and password.
- Passwords are hashed using bcryptjs.
- Successful login returns a signed JWT used by protected API routes.
- Backend middleware checks authentication and role permissions.
- Creator and approver operations are handled through protected API endpoints.

### Purchase order workflow
- Creators can create POs and save drafts.
- Creators can submit their POs for approval.
- Approvers can view pending POs and approve or reject them.
- Rejection requires a reason.
- A creator can edit a draft or rejected PO and resubmit it.
- PO numbers are checked for duplicates; the database schema also defines a unique PO number.

### PDF extraction and validation
- The PDF upload endpoint accepts PDF files up to 5 MB.
- Digital PDF text is parsed to identify PO header fields and line items.
- Extracted values are placed into an editable review form.
- The application checks line-item calculations and compares the calculated total with the printed PO total.
- Duplicate PO numbers are flagged.
- If a PDF has no usable text (for example, a scan or garbled text), the user is informed and can enter the PO details manually.
- OCR for scanned PDFs was not implemented; it is an optional extension in the assignment.

## 5. Architecture and request journey

```text
User's browser
   |
   | HTTPS: React application
   v
Render Static Site (React + Vite)
   |
   | API requests + JWT
   v
Render Web Service (Node.js + Express)
   |                    |
   | Mongoose queries   | PDF upload / text extraction
   v                    v
MongoDB Atlas       Multer memory buffer
   |
   v
PO records, users, statuses and approval history
```

For a normal API request, the browser sends an HTTP request to the Express backend, including the JWT for protected routes. The backend authenticates the user, checks the requested role and ownership rules, performs the operation against MongoDB Atlas, and returns a JSON response.

For PDF extraction, the browser sends the selected PDF as multipart form data to the backend. Multer temporarily holds the upload in memory and `pdf-parse` reads its text layer. The backend extracts available fields and returns them to the frontend for user review and correction. The PDF is **not currently persisted in a cloud object-storage bucket**.

## 6. Local setup

### Requirements
- Node.js and npm
- A MongoDB Atlas database (or another compatible MongoDB deployment)

### Backend

```bash
cd server
npm install
```

Create `server/.env` using the variable names in `.env.example` and supply your own values:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
```

Start the backend:

```bash
npm run dev
```

The backend runs at `http://localhost:5000` by default.

### Frontend

In another terminal:

```bash
cd client
npm install
```

Create `client/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Vite will print the local frontend URL, usually `http://localhost:5173`.

## 7. Deployment configuration

The frontend is deployed as a Render Static Site with:
- Root directory: `client`
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_API_URL` set to the deployed backend URL

The backend is deployed as a Render Web Service with:
- Root directory: `server`
- Build command: `npm install`
- Start command: `node index.js`
- Environment variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `NODE_ENV=production`

`CLIENT_URL` must contain the exact deployed frontend origin so the backend CORS configuration permits browser requests from the frontend.

## 8. Known limitations and next steps

The following limitations should be considered when evaluating this submission:

1. **Original PDF object storage:** Uploaded PDFs are processed in memory and are not currently saved to a durable object-storage service. Consequently, the original PDF is not guaranteed to be available for reopening later from a PO record. A production implementation should upload the original to a private bucket (for example, S3, Cloudflare R2, or Supabase Storage), save its object key/URL in MongoDB, and serve it through an appropriately secured URL.
2. **OCR:** Scanned or garbled PDFs are not OCR-processed. They fall back to manual entry, as permitted by the assignment. OCR could be added using an OCR engine such as Tesseract or a managed document-processing service, followed by the same validation and human-review steps.
3. **Health check:** The current `/health` endpoint was verified to return a successful response after deployment. The implementation should be extended to explicitly verify MongoDB connectivity and return a non-success HTTP status when the database is unavailable.
4. **Audit history presentation:** Approval/workflow events are recorded by the backend. Verify the history display on the PO detail view before claiming that the full audit timeline is visible to users.
5. **Production hardening:** Further work could include automated API tests for all authorization edge cases, stricter request validation, rate limiting, and more robust monitoring.

## 9. Security and access-control decisions

- Passwords are stored as hashes rather than plaintext.
- Protected API routes require a valid JWT.
- Role checks are performed by backend middleware rather than relying only on frontend button visibility.
- Creator ownership checks should be enforced on PO read/update/submit operations.
- Approval and rejection should be restricted to approvers, and the backend must reject a decision by the PO's creator.
- Secrets are supplied through environment variables and must not be committed to Git.

**Before final submission:** test the deployed service with all four accounts and verify that creator ownership and self-approval restrictions work through the API, not just through the UI.

## 10. AI assistance disclosure

AI assistance was used during development for planning, debugging, implementation guidance, deployment troubleshooting, and documentation. The developer reviewed and tested changes while integrating them into the project.

The unedited AI conversation export should be placed in `ai-session/` if available. Share link: [PASTE CHATGPT SHARE LINK, IF AVAILABLE]

---

**Final verification before resubmission**
- Replace candidate details and all URL placeholders.
- Confirm the repository is public and contains no `.env` or credentials.
- Confirm the frontend and backend URLs are reachable.
- Confirm the README credentials match the deployed database.
- Add the unedited AI transcript under `ai-session/` if available.
