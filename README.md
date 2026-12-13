# myKAPA

AI beauty, grooming and style companion. Cloudflare Worker deployment pending.


## MyKaPA Control Room

The protected traffic dashboard is available at `/control-room` after deployment.

### Cloudflare setup

1. In Workers & Pages, open the `mykapa` Worker and create the Analytics Engine dataset named `mykapa_traffic` if it is not created automatically on first write.
2. Add these Worker secrets:
   - `CONTROL_ROOM_USER`: administrator login name.
   - `CONTROL_ROOM_PASSWORD`: a long, unique password.
   - `CF_ACCOUNT_ID`: Cloudflare account ID.
   - `CF_API_TOKEN`: API token with permission to read Analytics Engine data for this account.
3. Deploy the Worker from this branch after reviewing and merging the pull request.

The Worker records page views for public pages and stores the page path, country code and referrer. The dashboard reports page views, top pages and countries. It does not identify unique people. Analytics starts accumulating after this version is deployed; historical traffic is not backfilled.
