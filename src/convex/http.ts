import { httpRouter } from "convex/server";
import { auth } from "./auth";

const http = httpRouter();

// Exposes `/.well-known/openid-configuration` (which auth.config.ts validates
// self-issued JWTs against) and the `/api/auth/*` OAuth/OTP routes. Without
// this, sign-in actions run but sessions can never validate, so the client
// loops back to /auth forever.
auth.addHttpRoutes(http);

export default http;
