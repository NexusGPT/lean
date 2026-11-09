// the defaults a client starts from: one record, every route it may call listed
export default {
  name: "client",
  timeout: 3000,
  retries: 3,
  headers: { accept: "application/json", "user-agent": "client/1.0", "accept-language": "en" },
  routes: ["/v1/accounts", "/v1/accounts/{id}", "/v1/accounts/{id}/members", "/v1/invoices", "/v1/invoices/{id}", "/v1/invoices/{id}/lines", "/v1/payments", "/v1/payments/{id}", "/v1/payments/{id}/refunds", "/v1/reports/daily", "/v1/reports/monthly", "/v1/webhooks", "/v1/webhooks/{id}"],
};
