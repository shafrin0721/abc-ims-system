# ABC Healthcare Group – Image Management System (IMS)

The ABC Healthcare Group Image Management System (IMS) is a working implementation of the service-oriented system proposed in the CWK1 report. It is designed to manage patient imaging records, staff accounts, diagnostic reports and billing activities through a centralised application.

The system uses **React** for the front end and **Node.js with Express** for the back end. Data is stored in JSON files, so there is no need to install or configure a separate database.

## Getting Started

### Requirements

Before running the application, make sure you have **Node.js 18 or later** installed. The project has been tested using Node.js 22.

### Installation and Running the Application

The application can be set up and started using the following two commands:

```bash
npm run setup
```
This command installs the dependencies required by both the server and client and builds the React application.

```bash
npm start
```
Once the server starts, open the following address in your browser:

**http://localhost:4000**

The Express server handles both the API requests and the React application through a single port.

Sample demonstration data is automatically added the first time the application is started.

## User Accounts and Access Permissions

The system includes four user roles, each with different permissions based on their responsibilities within the healthcare organisation.

| Role | Username | Password | Access and Permissions |
|---|---|---|---|
| Admin | `admin` | `admin123` | Full system access, including staff management, record deletion and audit log access. |
| Doctor | `doctor` | `doctor123` | Manage patients, access medical images and reports, confirm diagnoses and view billing information. |
| Radiologist | `radiologist` | `radio123` | Upload and classify medical images, prepare diagnostic reports and confirm reports. |
| Finance | `finance` | `finance123` | Manage billing records and view financial summaries and totals, without access to modify clinical information. |

These accounts are provided for demonstration and testing purposes.

## Development Mode

Developers can run the front end and back end separately when making changes to the application.

Start the Express server using:

```bash
npm run dev:server
```

The API will be available at:

**http://localhost:4000**

To start the React development server, open another terminal and run:

```bash
npm run dev:client
```

The React application will then be available at:

**http://localhost:5173**

During development, Vite automatically forwards API requests to the Express server running on port 4000.

## Testing

The project includes automated tests to check whether the API endpoints and their main functionalities work as expected.

Run the test suite using:

```bash
npm test
```

The test suite contains **26 end-to-end API checks**. These tests run against a temporary data store, allowing the main application data to remain unaffected during testing.

## Resetting the Application Data

If you want to restore the application to its original demonstration state, first stop the running server.

Then delete the following files:

- `server/data/ims.json` – contains the application's stored data.
- Files inside `server/uploads/` – contains uploaded medical images.

After removing these files, restart the application:

```bash
npm start
```

The system will automatically generate a fresh data store and add the initial demonstration records.

## System Architecture

The application follows a service-oriented architecture, as described in Section 3 of the CWK1 report. The React client communicates with the Express API, which manages authentication, access permissions and requests between the different services.

The main components are organised as follows:

```text
React Client
     |
     v
API Gateway (Express)
     |
     |-- Identity Service
     |     Users, bcrypt password hashing and authentication tokens
     |
     |-- Patient Service
     |     Patient accounts and patient statistics
     |
     |-- Staff Service
     |     Staff accounts and role management
     |
     |-- Imaging Service
     |     Image uploads, classification and retrieval
     |
     |-- Workflow Service
     |     Task tracking, timestamps and workflow coordination
     |
     |-- Diagnosis Service
     |     Draft and confirmed diagnostic reports
     |
     |-- Billing Service
     |     Charges, patient billing and group totals
     |
     |-- Audit Service
           Append-only activity records and event-based logging
```

Each service is maintained separately within the `server/src/services/` directory and is responsible for its own data and operations. Communication between services takes place through exported functions or the event bus rather than directly accessing another service's internal implementation.

This structure helps keep the application modular and makes it easier to maintain, test and extend. It also means that individual services could be separated and deployed independently in the future if the system needs to scale.

## API Overview

The application provides REST API endpoints for authentication, patient management, staff administration, medical imaging, diagnostic reporting, workflow management, billing and audit activities.

All API endpoints require authentication using a valid JWT access token, with the exception of the login endpoint:

```http
POST /api/auth/login
```

For all other API requests, the client must include the following HTTP header:

```http
Authorization: Bearer <token>
```

The API also applies role-based access control (RBAC) to ensure that users can only perform actions permitted by their assigned roles.

---

**Project:** ABC Healthcare Group – Image Management System  
**Technology Stack:** React, Node.js, Express and JSON-based file persistence  
**Architecture:** Service-Oriented Architecture (SOA)  
**Purpose:** Demonstration of the IMS proposed in the CWK1 report.