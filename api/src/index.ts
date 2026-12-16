// @ts-nocheck
import { createApp } from "./app.js";
import { env } from "./config.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`RoleCompass API listening on http://localhost:${env.PORT}`);
});
