# Sejahtera Abadi Management System

A modern, full-stack management application built with Next.js, designed for efficient business operations, inventory tracking, and sales management.

## 🚀 Tech Stack

- **Framework**: [Next.js 15+](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Database**: [PostgreSQL](https://www.postgresql.org/) with [Drizzle ORM](https://orm.drizzle.team/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/), [Shadcn UI](https://ui.shadcn.com/)
- **State Management**: [Zustand](https://github.com/pmndrs/zustand), [TanStack Query](https://tanstack.com/query/latest)
- **Authentication**: JWT-based with Trusted Device verification
- **Tables**: [TanStack Table](https://tanstack.com/table/latest)
- **Forms**: [React Hook Form](https://react-hook-form.com/) with [Zod](https://zod.dev/) validation
- **Reporting**: [ExcelJS](https://github.com/exceljs/exceljs) for exports, [jsPDF](https://github.com/parallax/jsPDF) for PDF generation
- **AI Analyst**: [Mastra](https://mastra.ai/) agent + [assistant-ui](https://www.assistant-ui.com/) chat with Groq models (read-only, permission-aware tools)

## ✨ Key Features

- **Dashboard**: Real-time overview of business metrics and statistics.
- **Client Management**: Maintain a comprehensive database of clients and their transaction history.
- **Inventory/Stock**: Track stock levels, manage purchases, and monitor product movements.
- **Sales & Purchases**: Streamlined workflow for recording sales and procurement.
- **Returns Management**: Handle product returns efficiently.
- **Salesmen Tracking**: Monitor salesmen performance and assignments.
- **Role-Based Access Control (RBAC)**: Fine-grained permissions for different user roles.
- **Trusted Device Auth**: Enhanced security via device fingerprinting and email verification.
- **Data Export/Backup**: Export reports to Excel and PDF formats, with backup capabilities.
Pada formulir penjualan dan edit penjualan, pilihan barang muncul di bawah field dengan kolom nama dan sisa stok terpisah; pencarian menggunakan nama barang. Sisa stok langsung mengikuti item yang ditambah, diubah, atau dihapus dari draft tanpa menyimpan nota. Saat mengedit nota, hanya selisih dari jumlah yang sudah tersimpan yang memengaruhi sisa stok. Tombol panah berpindah langsung antara pilihan pertama dan terakhir saat mencapai ujung daftar.


### Keyboard Shortcuts

- On `/edit/sales`, press **F1** to open **Check Harga**, including while an input is focused. Select a client and invoice first, just as when using the button. The shortcut prevents the browser's default F1 help action and is removed when leaving the page.
- The `/edit/sales` **Check Harga** modal lists every matching sale line for the selected client, newest first. Each result shows the saved price, invoice number, and sale date, including multiple sales of the same item.
- Only results from the invoice being edited show **Nota aktif**. Unsaved edits do not change the price history.
- The `/edit/sales` invoice picker and detail load require `sales.update`,
  not return permissions. The picker shows the selected client's invoices
  that have no returns.

### Editing Receivables and Payables

- On `/edit/receivables` and `/edit/payables`, adding an invoice preserves its full invoice value for display and calculates the remaining balance from its current outstanding balance minus the payment being added. **Add Full Payment** pays only the outstanding balance, including for invoices with earlier payments.
- Editing a draft payment recalculates the remaining balance from the original
  available balance minus all current draft payments for that invoice.
- The sales and purchase invoice menus (`GET /api/sales?for_menu=true` and `GET /api/purchases?for_menu=true`) include `id`, `invoice_number`, `invoice_value`, and `balance_due`.

### Transaction Integrity

- Payment creation and edits validate the total per invoice against the current
  database balance and the invoice's client. An edit can reuse its own prior
  payment once; it cannot spend amounts paid by other transactions.
- Returns are limited to unpaid invoices for the selected client and to the
  remaining quantity on each invoice line. Purchase returns also check available stock.
- Purchase edits validate stock per item after applying the net quantity change.
  An edit that would leave negative stock is rejected without changing the invoice.

## 🛠️ Getting Started

### Prerequisites

- Node.js 22.13+ (required by `@mastra/core`)
- [pnpm](https://pnpm.io/installation) (use the version pinned in `package.json`)
- PostgreSQL database

### Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd new-sejahtera-abadi
   ```

2. **Install dependencies:**
   ```bash
   pnpm install --frozen-lockfile
   ```

3. **Environment Setup:**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   Set `JWT_SECRET` in `.env` and in the deployment environment before starting
   the app. Generate a unique value with `openssl rand -hex 32`. The server
   rejects a missing or blank secret. If a deployment used the old fallback
   or a shared placeholder, replace it; users must sign in again.

4. **Database Setup:**
   Generate and run migrations:
   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```

5. **Seed Initial Data:**
   ```bash
   pnpm db:seed
   ```

6. **Run the development server:**
   ```bash
   pnpm dev
   ```

Open [http://localhost:3000](http://localhost:3000) to see the application.

### Login Approval Email (Resend)

Login requests from untrusted devices send an approval email to `OWNER_EMAIL`
through [Resend](https://resend.com/docs/send-with-nextjs).
Configure these variables in `.env` and in your deployment environment:

```dotenv
RESEND_API_KEY=re_your_api_key
RESEND_FROM_EMAIL="POS Security <security@your-domain.com>"
OWNER_EMAIL=admin@example.com
NEXT_PUBLIC_APP_URL=https://your-app.example.com
```

- Create an API key with permission to send emails in Resend.
- Verify the sender domain in [Resend Domains](https://resend.com/domains)
  and use an address on that domain for `RESEND_FROM_EMAIL`. A Gmail address
  cannot be used as the sender; `OWNER_EMAIL` can still be a Gmail address.
- For limited testing, `POS Security <onboarding@resend.dev>` can send only
  to the email address associated with your Resend account.
- Set `NEXT_PUBLIC_APP_URL` to the application's reachable URL so the
  approve, remember-device, and reject links work for the owner.
- SMTP credentials are no longer used. Restart the application after changing
  environment variables.

After the owner approves, continue in the same browser that requested login.
The browser can claim the approval once within one hour of the request.
Login requests started before this update must be restarted. Remembered
browsers need their `device_token` cookie; clearing it requires a new approval.

## AI Analyst (Groq)

The AI Analyst page (`/ai-analyst`) answers read-only business questions using
Mastra tools whose access follows the signed-in user's existing module
permissions (`sales.view`, `purchase.view`, `profit-loss.view`,
`sales.payment.view`, `purchase.payment.view`, `sales.return.view`,
`purchase.return.view`, `client.view`, `stock.view`, `inventory-ledger.view`,
`asset-value.view`). Access to the page and chat route requires `ai.analyst.view`.
Flexible breakdowns, rankings, and period totals for sales and purchases use one
semantic `get_report` tool (dataset, groupBy, sortBy, date range); combined
sales+purchase item transaction counts require both `sales.view` and
`purchase.view`. Specialized tools remain for reports with dedicated business
rules such as Laporan Laba Rugi, inventory ledger, returns, and client balances.

For questions about actual invoice lines, ask for historical selling or purchase
prices, items bought together, or comparisons by client, city, month or year.
`query_transactions` uses `sales.view` or `purchase.view` for the requested side.
“Pernah” searches all retained invoices, not data removed by a yearly cutoff.
Prices and amounts are before invoice discounts and returns. Below-capital
comparisons require `stock.view` and use today's Modal, not historical costs.
Results are paged (up to 100 rows per page); narrow the dates or item filter
if a query exceeds five seconds.

Configure these variables in `.env` and in your deployment environment:

```dotenv
GROQ_API_KEY=gsk_your_api_key
AI_ANALYST_MODEL=groq/openai/gpt-oss-120b
```

- `GROQ_API_KEY` is server-only; never expose it as `NEXT_PUBLIC_*`.
- `AI_ANALYST_MODEL` is optional and defaults to `groq/openai/gpt-oss-120b`.
- Run `pnpm db:seed` to add the `ai.analyst.view` permission, then assign it to
  roles from the Role settings page. Users must sign in again after a role
  change because the page guard reads permissions from the session token.
- Run `pnpm db:migrate` to create the `ai_analyst_threads` table. Conversations
  are saved automatically after each completed answer in the sidebar history,
  scoped to the signed-in user; each user can only load, update, or delete their
  own threads.
- Chat requests are rate limited in memory per user (20 requests per minute per
  server instance). For multi-instance deployments, use a shared external rate
  limiter in front of the route.
- Business data from tool results is sent to Groq to generate answers. Review
  data-sharing requirements before enabling the feature in production.

## Access Controls

Role permissions require `role.view` to read and `role.update` to change.
Both the yearly cutoff preview and execution require `system.cutoff`.

## 📁 Project Structure

- `app/`: Next.js App Router (pages and API routes)
- `components/`: Reusable UI components (Shadcn + custom)
- `drizzle/`: Database schema, migrations, and seeders
- `hooks/`: Custom React hooks
- `lib/`: Utility libraries and configurations
- `modules/`: Feature-specific logic and components
- `stores/`: Zustand state stores
- `utils/`: Helper functions

## 🧪 Testing

Run the test suite:
```bash
pnpm test
```

## 📝 License

This project is private and confidential.
