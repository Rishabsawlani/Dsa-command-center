const push = require("web-push"),
  config = require("../config.json");
module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== "Bearer " + secret)
    return res.status(401).end();
  push.setVapidDetails(
    "https://dsa-command-center-rs.vercel.app",
    config.push,
    process.env.VAPID_PRIVATE,
  );
  const r = await fetch(config.url + "/rest/v1/rpc/dsa_due", {
    method: "POST",
    headers: { apikey: config.key, "Content-Type": "application/json" },
    body: JSON.stringify({ secret }),
  });
  if (!r.ok) return res.status(502).end();
  const results = await Promise.allSettled(
    (await r.json()).map(async ({ endpoint, keys, total }) => {
      const u = new URL(endpoint);
      if (
        u.protocol !== "https:" ||
        u.port ||
        !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/.test(
          u.hostname,
        )
      )
        throw Error();
      return push.sendNotification({ endpoint, keys }, String(total), {
        TTL: 43200,
        timeout: 8000,
      });
    }),
  );
  res.json({
    sent: results.filter((x) => x.status === "fulfilled").length,
    attempted: results.length,
  });
};
