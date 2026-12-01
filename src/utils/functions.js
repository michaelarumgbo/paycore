import jwt from "jsonwebtoken";

export const newAccessToken = (wallet) =>
  jwt.sign(
    { id: wallet.id, email: wallet.email },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "1h" },
  );
