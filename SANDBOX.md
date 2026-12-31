# Inspect a NetSuite sandbox schema

The local connector reads a single record type's metadata over HTTPS. It makes no changes and never requests business rows. GitHub Pages and the public Worker do not receive NetSuite credentials or the field list. Only use a sandbox you have permission to inspect.

1. Ask the sandbox administrator to enable REST Web Services and provide an authorized OAuth 2.0 integration and least-privilege role for the record type. Use a short-lived sandbox access token. This connector does not issue or refresh tokens.
2. In a trusted PowerShell session at the repository root, use Node 22.19 or newer. Enter the sandbox account ID at the first prompt. Type the access token only at the masked prompt. Never send it in chat or put it in a VITE variable.

```powershell
$env:NS_SANDBOX_ACCOUNT = Read-Host "Sandbox ID (for example 123456_SB1)"
$secret = Read-Host "Sandbox OAuth access token" -AsSecureString
try {
    $env:NS_OAUTH_TOKEN = [System.Net.NetworkCredential]::new("",$secret).Password
    npm run sandbox -- customer
} finally {
    Remove-Item Env:NS_OAUTH_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:NS_SANDBOX_ACCOUNT -ErrorAction SilentlyContinue
    $secret.Dispose()
}
```

3. Choose customer, salesOrder, inventoryItem or vendor. In SuiteMind open Sandbox and import the resulting sandbox-*.json file. The file contains field names only. Custom field names can still be confidential, so keep the file private. Remove the file when finished.

If authentication fails, obtain another sandbox token through your authorized workflow. For 403 check role permissions. The connector rejects production IDs, arbitrary hostnames and redirects. Automated tests simulate the transport and do not establish live connectivity.

[Oracle metadata service](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_1540810174.html) · [Account-specific domains](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_1498754928.html)
