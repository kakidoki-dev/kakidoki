
"use server";

import { redirect } from "next/navigation";
import { safeRedirectPath } from "@/lib/safe-redirect";
import {
  blockedLanguageMessage,
  hasBlockedLanguage,
} from "@/lib/blocked-language";
import { isUuid } from "@/lib/uuid";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

function verifyEmailUrl(formData: FormData, extra: Record<string, string> = {}) {
  const next = String(formData.get("next") ?? "");
  const params = new URLSearchParams({
    email: String(formData.get("email") ?? "").trim(),
    ...(next ? { next } : {}),
    ...extra,
  });

  return `/verify-email?${params.toString()}`;
}

export async function register(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();
  const displayName = String(formData.get("displayName") ?? "").trim();

  if (!email || !password || !username || !displayName) {
    redirect("/register?error=Please%20complete%20all%20fields");
  }

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    redirect(
      "/register?error=Username%20must%20be%203-24%20characters%20and%20contain%20only%20letters%2C%20numbers%2C%20and%20underscores"
    );
  }

  if (password.length < 8) {
    redirect("/register?error=Password%20must%20be%20at%20least%208%20characters");
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (await hasBlockedLanguage(supabase, username, displayName)) {
    redirect(`/register?error=${encodeURIComponent(blockedLanguageMessage)}`);
  }

  const { data: existingUsername, error: usernameLookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (usernameLookupError) {
    console.error("Username availability check failed:", usernameLookupError.message);
    redirect("/register?error=Unable%20to%20check%20username.%20Please%20try%20again");
  }

  if (existingUsername) {
    redirect("/register?error=That%20username%20is%20already%20taken");
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username,
        display_name: displayName,
      },
      emailRedirectTo: siteUrl
        ? `${siteUrl}/auth/callback`
        : undefined,
    },
  });

  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}`);
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(safeRedirectPath(String(formData.get("next") ?? "")));
  }

  redirect(verifyEmailUrl(formData));
}

export async function verifySignupCode(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const token = String(formData.get("token") ?? "").replace(/\D/g, "");

  if (!email || !/^\d{6}$/.test(token)) {
    redirect(
      verifyEmailUrl(formData, {
        error: "Enter the six-digit code from your email.",
      })
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "email",
  });

  if (error) {
    redirect(
      verifyEmailUrl(formData, {
        error:
          "That code is invalid or expired. Request a new one and try again.",
      })
    );
  }

  revalidatePath("/", "layout");
  redirect(safeRedirectPath(String(formData.get("next") ?? "")));
}

export async function resendSignupCode(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    redirect("/register?error=Enter%20your%20email%20address");
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const supabase = await createClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: siteUrl ? `${siteUrl}/auth/callback` : undefined,
    },
  });

  if (error) {
    redirect(verifyEmailUrl(formData, { error: error.message }));
  }

  redirect(
    verifyEmailUrl(formData, {
      success: "resent",
      sentAt: String(Date.now()),
    })
  );
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) {
    redirect("/login?error=Please%20enter%20your%20email%20and%20password");
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const params = new URLSearchParams({
      error: error.message,
      ...(next ? { next } : {}),
    });

    redirect(`/login?${params.toString()}`);
  }

  // The phone navigation shows different buttons once signed in.
  revalidatePath("/", "layout");
  redirect(safeRedirectPath(next));
}

export async function logout() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  revalidatePath("/", "layout");
  redirect("/login");
}

export async function updateProfile(formData: FormData) {
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();

  const displayName = String(formData.get("displayName") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const avatarFile = formData.get("avatar");

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    redirect(
      "/profile/edit?error=Username%20must%20be%203-24%20characters%20and%20contain%20only%20letters%2C%20numbers%2C%20and%20underscores"
    );
  }

  if (displayName.length > 40) {
    redirect(
      "/profile/edit?error=Display%20name%20must%20be%2040%20characters%20or%20less"
    );
  }

  if (bio.length > 250) {
    redirect("/profile/edit?error=Bio%20must%20be%20250%20characters%20or%20less");
  }

  // Only present when the form showed these fields.
  const hasReadingSettings = formData.get("hasReadingSettings") === "1";
  const goalText = String(formData.get("yearlyGoal") ?? "").trim();
  const yearlyGoal = goalText ? Number(goalText) : null;
  const favoriteIds = formData.getAll("mediaId").map(String).filter(isUuid);

  if (
    yearlyGoal !== null &&
    !(Number.isInteger(yearlyGoal) && yearlyGoal >= 1 && yearlyGoal <= 1000)
  ) {
    redirect(
      "/profile/edit?error=Your%20yearly%20goal%20must%20be%20between%201%20and%201%2C000"
    );
  }

  if (favoriteIds.length > 5) {
    redirect("/profile/edit?error=Choose%20up%20to%205%20favorites");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (await hasBlockedLanguage(supabase, username, displayName, bio)) {
    redirect(
      `/profile/edit?error=${encodeURIComponent(blockedLanguageMessage)}`
    );
  }

  // Get the existing profile picture.
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .single();

  let avatarUrl = existingProfile?.avatar_url ?? null;

  // Upload a new picture only if one was selected.
  if (avatarFile instanceof File && avatarFile.size > 0) {
    const allowedTypes: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = allowedTypes[avatarFile.type];

    if (!extension) {
      redirect(
        "/profile/edit?error=Please%20upload%20a%20JPG%2C%20PNG%2C%20or%20WebP%20image"
      );
    }

    if (avatarFile.size > 5 * 1024 * 1024) {
      redirect(
        "/profile/edit?error=Profile%20picture%20must%20be%205MB%20or%20smaller"
      );
    }

    const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, avatarFile, {
        contentType: avatarFile.type,
        upsert: false,
      });

    if (uploadError) {
      redirect(
        `/profile/edit?error=${encodeURIComponent(
          "Unable to upload profile picture: " + uploadError.message
        )}`
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("avatars")
      .getPublicUrl(filePath);

    avatarUrl = publicUrlData.publicUrl;
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username,
      display_name: displayName || null,
      bio: bio || null,
      avatar_url: avatarUrl,
      ...(hasReadingSettings && {
        show_reading: formData.get("showReading") === "on",
        yearly_goal: yearlyGoal,
      }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    if (error.code === "23505") {
      redirect("/profile/edit?error=That%20username%20is%20already%20taken");
    }

    redirect("/profile/edit?error=Unable%20to%20update%20profile");
  }

  if (hasReadingSettings) {
    const { error: favoritesError } = await supabase.rpc(
      "set_profile_favorites",
      { p_media_ids: favoriteIds }
    );

    if (favoritesError) {
      console.error("Saving favorites failed:", favoritesError.message);
      redirect(
        "/profile/edit?error=Your%20profile%20was%20saved%2C%20but%20your%20favorites%20were%20not"
      );
    }
  }

  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  revalidatePath("/");

  redirect("/profile?updated=true");
}


export async function removeProfilePicture() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      avatar_url: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    redirect(
      "/profile/edit?error=Unable%20to%20remove%20profile%20picture"
    );
  }

  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  revalidatePath("/");

  redirect("/profile/edit");
}

export async function updateAccountEmail(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/account/settings?error=Enter%20a%20valid%20email%20address");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({ email });

  if (error) {
    redirect(`/account/settings?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/dashboard");
  redirect("/account/settings?success=email");
}

export async function updateAccountPhone(formData: FormData) {
  const phoneNumber = String(formData.get("phoneNumber") ?? "").trim();

  if (phoneNumber && !/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
    redirect(
      "/account/settings?error=Choose%20a%20country%20and%20enter%20a%20valid%20phone%20number"
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({
    data: { phone_number: phoneNumber || null },
  });

  if (error) {
    redirect(`/account/settings?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/account/settings");
  redirect("/account/settings?success=phone");
}

export async function updateAccountPassword(formData: FormData) {
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (newPassword.length < 8) {
    redirect(
      "/account/settings?error=New%20password%20must%20be%20at%20least%208%20characters"
    );
  }

  if (newPassword !== confirmPassword) {
    redirect("/account/settings?error=New%20passwords%20do%20not%20match");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
    current_password: currentPassword,
  });

  if (error) {
    redirect(`/account/settings?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/account/settings");
  redirect("/account/settings?success=password");
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/forgot-password?error=Enter%20a%20valid%20email%20address");
  }

  const supabase = await createClient();
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/account/update-password`,
  });

  if (error) {
    redirect(`/forgot-password?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/forgot-password?sent=true");
}

export async function setPasswordFromReset(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (password.length < 8) {
    redirect(
      "/account/update-password?error=Password%20must%20be%20at%20least%208%20characters"
    );
  }

  if (password !== confirmPassword) {
    redirect("/account/update-password?error=Passwords%20do%20not%20match");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      "/login?error=Open%20the%20password%20reset%20link%20from%20your%20email%20first"
    );
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    redirect(
      `/account/update-password?error=${encodeURIComponent(error.message)}`
    );
  }

  redirect("/login?success=password-reset");
}

export async function updateAdultContentPreference(formData: FormData) {
  const enabled = formData.get("showAdultContent") === "on";
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ is_adult_content_enabled: enabled })
    .eq("id", user.id);

  if (error) {
    redirect(
      `/account/settings?error=${encodeURIComponent(
        "Unable to save the 18+ content setting."
      )}`
    );
  }

  revalidatePath("/", "layout");
  redirect("/account/settings?success=adult-content");
}