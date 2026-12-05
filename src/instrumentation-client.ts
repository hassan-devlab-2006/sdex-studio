import { installApiToken } from "@/lib/client/apiAuth";

// Runs before the app's own code, so the first fetch already carries the install token.
installApiToken();
