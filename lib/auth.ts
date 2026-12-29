import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
export const options: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ account, profile }) {
      return !!(
        account?.provider === "google" &&
        profile?.email &&
        (profile as { email_verified?: boolean }).email_verified === true
      );
    },
    async session({ session, token }) {
      if (session.user && token.sub)
        Object.assign(session.user, { uid: token.sub });
      return session;
    },
  },
};
export async function getShopUser() {
  if (!process.env.NEXTAUTH_SECRET) return null;
  const user = (await getServerSession(options))?.user as
    | { email?: string; name?: string; uid?: string }
    | undefined;
  if (!user?.email || !user.uid) return null;
  return {
    email: user.email,
    userId: user.uid,
    displayName: user.name || user.email,
  };
}
