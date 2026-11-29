import mongoose from "mongoose";
import { env } from "./env.js";

let supportsTransactions = false;

export async function configureTransactions() {
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  supportsTransactions = Boolean(hello.setName || hello.msg === "isdbgrid");

  if (env.MONGODB_REQUIRE_TRANSACTIONS && !supportsTransactions) {
    throw new Error("MONGODB_REQUIRE_TRANSACTIONS=true требует MongoDB replica set или sharded cluster");
  }
}

export async function withTransaction(work) {
  if (!supportsTransactions) return work(undefined);

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
