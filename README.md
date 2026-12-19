
# MarketFlow-padideh-pazoki
### E-Commerce Order Management System

MarketFlow is a full-stack e-commerce project developed as a university assignment. It demonstrates product ordering, input validation, payment simulation, inventory management, and order processing.

## Technologies

- Frontend: React, Vite, JavaScript, CSS
- Backend: n8n Cloud
- Database: PostgreSQL (Neon)
- API Testing: Postman
- Version Control: Git and GitHub

## Architecture

React Frontend → n8n Webhook → Validation → Payment Simulation → PostgreSQL Function → JSON Response

## Main Features

- Product selection and order submission
- Input and order validation
- Payment success and failure handling
- Duplicate order detection
- Inventory availability checks
- Automatic stock deduction
- Database-backed order and order-item records
- Structured API responses

## Project Structure

- `01_Frontend/` – React application source code
- `02_Backend/` – Exported n8n workflow
- `03_Database/` – PostgreSQL schema and function backup
- `04_Documentation/` – Project report and screenshots

## Running the Frontend

1. Install Node.js.
2. Open the frontend folder in a terminal.
3. Install dependencies:

   `npm install`

4. Configure the production webhook URL in `.env.local`:

   `VITE_MARKETFLOW_WEBHOOK_URL=https://padideh.app.n8n.cloud/webhook/new-order`

5. Start the development server:

   `npm run dev`

6. Open the local address shown in the terminal.

## Database

The database backup contains the table definitions, constraints, relationships, initial products, and the `process_marketflow_order()` function.

The SQL script is intended for restoration in a new, empty PostgreSQL database.

## Backend Setup

The n8n workflow is provided as a JSON export. When importing it into another n8n instance, configure the PostgreSQL credentials and verify the webhook configuration.

## Notes

- Do not share database credentials or API secrets.
- The n8n workflow requires a working n8n instance.
- The frontend requires a configured backend webhook.

## Testing Guide

The following test cases can be used to verify the main functionality of MarketFlow.

### 1. Successful Order
- Open the MarketFlow website.
- Select a product and enter a valid quantity.
- Enter the customer name and submit the order.
- **Expected result:** The order is created successfully, payment is marked as successful, and product inventory is updated.

### 2. Duplicate Order
- Send an order request using an order ID that has already been processed.
- **Expected result:** The backend returns `DUPLICATE_ORDER` and prevents the same order from being processed twice.

### 3. Insufficient Stock
- Request a quantity greater than the available inventory.
- **Expected result:** The backend returns an insufficient-stock response. No inventory is deducted.

### 4. Payment Failure
- In the n8n workflow, temporarily configure the `Process Payment` simulation to return `false`.
- Publish the workflow and submit a new order.
- **Expected result:** The backend returns `PAYMENT_FAILED`, and inventory remains unchanged.
- Restore the payment simulation to `true` and publish the workflow after testing.

### 5. Input Validation
- Send an invalid order request directly to the production webhook, for example, an order with an empty customer name.
- **Expected result:** The backend rejects the request with `REJECTED` and returns a validation error.

### API Testing

The production webhook endpoint is:

`https://padideh.app.n8n.cloud/webhook/new-order`

- HTTP method: `POST`
- Content-Type: `application/json`
- API testing can be performed using Postman or cURL.

**Note:** The React frontend performs client-side validation, so certain invalid inputs must be tested directly through the API to verify backend validation independently.