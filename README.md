# myKAPA

AI beauty, grooming and style companion.

## MyKaPA Control Room

The protected traffic dashboard is available at `/control-room` after deployment. This implementation uses Cloudflare D1 rather than Analytics Engine.

### Required Cloudflare setup

1. In Cloudflare, open **Storage & databases → D1 SQL Database** and create a database named `mykapa-traffic`.
2. Open the database and copy its database ID.
3. In **Workers & Pages → mykapa → Settings → Bindings**, add a D1 database binding:
   - Variable name: `MYKAPA_DB`
   - Database: `mykapa-traffic`
4. Apply the SQL in `migrations/0001_page_views.sql` to the new database using the D1 Console's SQL query editor.
5. Add Worker secrets `CONTROL_ROOM_USER` and `CONTROL_ROOM_PASSWORD` for administrator login.
6. Deploy the Worker after the binding and secrets are saved.

The Worker records page path, country code, referrer and timestamp. The dashboard reports page views, daily activity, top pages and countries for 7/30/90-day windows. It does not identify unique people. Data collection begins after deployment; historical traffic is not backfilled.
