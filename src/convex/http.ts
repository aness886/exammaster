import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { handleChargilyWebhook } from "./payments";

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/chargily/webhook",
  method: "POST",
  handler: handleChargilyWebhook,
});

export default http;
