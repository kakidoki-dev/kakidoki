import { cache } from "react";
import { createClient } from "./server";

// Checking the session is a network call. cache() shares one result between all
// components that render the same page.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
});
