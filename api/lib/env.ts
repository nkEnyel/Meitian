import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  appId: required("APP_ID"),
  appSecret: required("APP_SECRET"),
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: required("DATABASE_URL"),
  /**
   * AC-03: penalización del ranking tras 30 días de inactividad. El documento
   * NO especifica el importe → configurable y 0 (desactivada) por defecto.
   */
  leaderboardPenaltyPoints: Math.max(
    0,
    Math.floor(Number(process.env.LEADERBOARD_PENALTY_POINTS ?? "0") || 0),
  ),
};
