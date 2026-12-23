// Makes the two keys for call alerts (D-059). Run once per server and keep the result private:
//   npm run push:keys -w @connect/web
import { pushKeys } from "../src/lib/push-keys.mjs";

const { publicKey, privateKey } = pushKeys();
console.log(`PUSH_PUBLIC_KEY=${publicKey}\nPUSH_PRIVATE_KEY=${privateKey}`);
