import { eq, sql } from "drizzle-orm";
import { db } from "../server/db";
import { accounts, players, chatMessages, rateLimits, inventoryItems, jukeboxQueue, jukeboxHistory } from "../shared/schema";

async function backfillAccountIds() {
  console.log("🔄 Starting account ID backfill process...");

  try {
    // 1. Update players table
    console.log("📝 Updating players table...");
    const playersUpdated = await db.execute(sql`
      UPDATE players 
      SET account_id = accounts.id 
      FROM accounts 
      WHERE players.wallet_address = accounts.wallet_address 
      AND players.account_id IS NULL
    `);
    console.log(`✅ Updated ${playersUpdated.rowCount} players records`);

    // 2. Update chatMessages table
    console.log("📝 Updating chatMessages table...");
    const chatUpdated = await db.execute(sql`
      UPDATE chat_messages 
      SET account_id = accounts.id 
      FROM accounts 
      WHERE chat_messages.wallet_address = accounts.wallet_address 
      AND chat_messages.account_id IS NULL
    `);
    console.log(`✅ Updated ${chatUpdated.rowCount} chatMessages records`);

    // 3. Update rateLimits table
    console.log("📝 Updating rateLimits table...");
    const rateLimitsUpdated = await db.execute(sql`
      UPDATE rate_limits 
      SET account_id = accounts.id 
      FROM accounts 
      WHERE rate_limits.wallet_address = accounts.wallet_address 
      AND rate_limits.account_id IS NULL
    `);
    console.log(`✅ Updated ${rateLimitsUpdated.rowCount} rateLimits records`);

    // 4. Update inventoryItems table
    console.log("📝 Updating inventoryItems table...");
    const inventoryUpdated = await db.execute(sql`
      UPDATE inventory_items 
      SET account_id = accounts.id 
      FROM accounts 
      WHERE inventory_items.wallet_address = accounts.wallet_address 
      AND inventory_items.account_id IS NULL
    `);
    console.log(`✅ Updated ${inventoryUpdated.rowCount} inventoryItems records`);

    // 5. Update jukeboxQueue table (using payerAddress)
    console.log("📝 Updating jukeboxQueue table...");
    const queueUpdated = await db.execute(sql`
      UPDATE jukebox_queue 
      SET payer_account_id = accounts.id 
      FROM accounts 
      WHERE jukebox_queue.payer_address = accounts.wallet_address 
      AND jukebox_queue.payer_account_id IS NULL
    `);
    console.log(`✅ Updated ${queueUpdated.rowCount} jukeboxQueue records`);

    // 6. Update jukeboxHistory table (using payerAddress)
    console.log("📝 Updating jukeboxHistory table...");
    const historyUpdated = await db.execute(sql`
      UPDATE jukebox_history 
      SET payer_account_id = accounts.id 
      FROM accounts 
      WHERE jukebox_history.payer_address = accounts.wallet_address 
      AND jukebox_history.payer_account_id IS NULL
    `);
    console.log(`✅ Updated ${historyUpdated.rowCount} jukeboxHistory records`);

    // Verification: Check how many records still need account_id
    console.log("\n🔍 Verification: Checking remaining NULL account_ids...");
    
    const playersNull = await db.execute(sql`SELECT COUNT(*) as count FROM players WHERE account_id IS NULL`);
    const chatNull = await db.execute(sql`SELECT COUNT(*) as count FROM chat_messages WHERE account_id IS NULL`);
    const rateLimitsNull = await db.execute(sql`SELECT COUNT(*) as count FROM rate_limits WHERE account_id IS NULL`);
    const inventoryNull = await db.execute(sql`SELECT COUNT(*) as count FROM inventory_items WHERE account_id IS NULL`);
    const queueNull = await db.execute(sql`SELECT COUNT(*) as count FROM jukebox_queue WHERE payer_account_id IS NULL`);
    const historyNull = await db.execute(sql`SELECT COUNT(*) as count FROM jukebox_history WHERE payer_account_id IS NULL`);

    console.log(`Players with NULL account_id: ${playersNull.rows[0].count}`);
    console.log(`ChatMessages with NULL account_id: ${chatNull.rows[0].count}`);
    console.log(`RateLimits with NULL account_id: ${rateLimitsNull.rows[0].count}`);
    console.log(`InventoryItems with NULL account_id: ${inventoryNull.rows[0].count}`);
    console.log(`JukeboxQueue with NULL payer_account_id: ${queueNull.rows[0].count}`);
    console.log(`JukeboxHistory with NULL payer_account_id: ${historyNull.rows[0].count}`);

    console.log("\n🎉 Account ID backfill process completed successfully!");

  } catch (error) {
    console.error("❌ Error during account ID backfill:", error);
    throw error;
  }
}

// Run the script if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  backfillAccountIds()
    .then(() => {
      console.log("🏁 Account ID backfill script completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Account ID backfill script failed:", error);
      process.exit(1);
    });
}

export { backfillAccountIds };