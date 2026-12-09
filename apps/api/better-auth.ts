import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import type { EmailSender } from "../../packages/application/email.ts";

type Database = Parameters<typeof betterAuth>[0]["database"];

export type BetterAuthConfig = {
  database: NonNullable<Database>;
  secret: string;
  baseURL: string;
  webOrigin: string;
  googleClientId?: string;
  googleClientSecret?: string;
  emailSender?: EmailSender;
};

export type ReturnTypeOfBetterAuth = ReturnType<typeof createBetterAuth>;

export function createBetterAuth(config: BetterAuthConfig) {
  const secureCookies = config.baseURL.startsWith("https://");
  const crossSite = new URL(config.baseURL).hostname !== new URL(config.webOrigin).hostname;
  const plugins = config.emailSender
    ? [magicLink({
        disableSignUp: false,
        expiresIn: 10 * 60,
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }) => {
          await config.emailSender?.send({
            to: email,
            subject: "Votre lien de connexion à Y'a plouf !",
            text: `Pour vous connecter à Y'a plouf !, ouvrez ce lien à usage unique :\n\n${url}\n\nCe lien expire dans 10 minutes. Si vous n'avez pas demandé cette connexion, ignorez ce message.`,
          });
        },
      })]
    : [];

  return betterAuth({
    appName: "Y'a plouf !",
    baseURL: config.baseURL,
    basePath: "/api/auth",
    database: config.database,
    secret: config.secret,
    trustedOrigins: [config.webOrigin],
    emailAndPassword: { enabled: false },
    socialProviders: config.googleClientId && config.googleClientSecret
      ? {
          google: {
            clientId: config.googleClientId,
            clientSecret: config.googleClientSecret,
            requireEmailVerification: true,
            disableSignUp: false,
          },
        }
      : {},
    account: {
      modelName: "auth_account",
      fields: {
        userId: "user_id",
        accountId: "account_id",
        providerId: "provider_id",
        accessToken: "access_token",
        refreshToken: "refresh_token",
        idToken: "id_token",
        tokenType: "token_type",
        accessTokenExpiresAt: "access_token_expires_at",
        refreshTokenExpiresAt: "refresh_token_expires_at",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        requireLocalEmailVerified: false,
      },
      encryptOAuthTokens: true,
    },
    user: {
      modelName: "app_user",
      fields: {
        emailVerified: "email_verified",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    session: {
      modelName: "auth_session",
      fields: {
        userId: "user_id",
        expiresAt: "expires_at",
        ipAddress: "ip_address",
        userAgent: "user_agent",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    verification: {
      modelName: "auth_verification",
      fields: {
        expiresAt: "expires_at",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
    },
    advanced: {
      cookiePrefix: "ya-plouf",
      useSecureCookies: secureCookies,
      defaultCookieAttributes: {
        sameSite: secureCookies && crossSite ? "none" : "lax",
        secure: secureCookies,
        httpOnly: true,
      },
      database: { generateId: () => crypto.randomUUID() },
    },
    plugins,
  });
}
