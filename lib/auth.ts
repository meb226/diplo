import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

/**
 * Google sign-in for the one route that spends money. Having a Google account
 * isn't enough: the address must also be listed in DIPLO_ALLOWED_EMAILS.
 *
 * Sessions are signed cookies, so there is still no database.
 */
export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      // Without this, someone signed in to one Google account who gets refused
      // is sent straight back with the same account.
      authorization: { params: { prompt: "select_account" } },
    }),
  ],
  // Long-lived because signing in again on the street costs you the plate.
  session: { strategy: "jwt", maxAge: 90 * 24 * 60 * 60 },
  pages: { signIn: "/", error: "/" },
  callbacks: {
    signIn({ profile }) {
      const verified = (profile as { email_verified?: boolean } | undefined)?.email_verified;
      return verified === true && isAllowed(profile?.email);
    },
  },
};

export type Access =
  | { status: "ok"; email: string | null }
  | { status: "signed_out" }
  | { status: "not_configured" };

/** The list is re-checked on every call, so removing an address takes effect at once. */
export async function checkAccess(): Promise<Access> {
  const configured =
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.NEXTAUTH_SECRET &&
    allowedEmails().length > 0;

  if (!configured) {
    // Fail closed: a forgotten variable must not leave a paid route open.
    return process.env.NODE_ENV === "production"
      ? { status: "not_configured" }
      : { status: "ok", email: null };
  }

  const email = (await getServerSession(authOptions))?.user?.email;
  return email && isAllowed(email) ? { status: "ok", email } : { status: "signed_out" };
}

function allowedEmails(): string[] {
  return (process.env.DIPLO_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function isAllowed(email: string | null | undefined): boolean {
  return Boolean(email) && allowedEmails().includes(email!.toLowerCase());
}
