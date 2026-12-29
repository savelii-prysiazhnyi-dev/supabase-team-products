import { createApp } from "./app.ts";

const app = createApp(Deno.env.get("APP_ORIGINS"));
Deno.serve(app.fetch);
