import { eq, sql } from "drizzle-orm";
import { db } from "../server/db";
import { accounts, players, chatMessages, rateLimits, inventoryItems, jukeboxQueue, jukeboxHistory } from "../shared/schema";

async function populateAccountsTable() {
  
  console.log("🔍 Collecting unique wallet addresses from all tables...");

  try {
    // Collect unique wallet addresses from all tables
    const uniqueWallets = new Set<string>();

    // Get wallet addresses from players table
    const playersData = await db.select({ walletAddress: players.walletAddress }).from(players);
    playersData.forEach(p => uniqueWallets.add(p.walletAddress));
    console.log(`Found ${playersData.length} wallet addresses in players table`);

    // Get wallet addresses from chatMessages table
    const chatData = await db.select({ walletAddress: chatMessages.walletAddress }).from(chatMessages);
    chatData.forEach(c => uniqueWallets.add(c.walletAddress));
    console.log(`Found ${chatData.length} wallet addresses in chatMessages table`);

    // Get wallet addresses from rateLimits table
    const rateLimitData = await db.select({ walletAddress: rateLimits.walletAddress }).from(rateLimits);
    rateLimitData.forEach(r => uniqueWallets.add(r.walletAddress));
    console.log(`Found ${rateLimitData.length} wallet addresses in rateLimits table`);

    // Get wallet addresses from inventoryItems table
    const inventoryData = await db.select({ walletAddress: inventoryItems.walletAddress }).from(inventoryItems);
    inventoryData.forEach(i => uniqueWallets.add(i.walletAddress));
    console.log(`Found ${inventoryData.length} wallet addresses in inventoryItems table`);

    // Get payer addresses from jukeboxQueue table
    const queueData = await db.select({ payerAddress: jukeboxQueue.payerAddress }).from(jukeboxQueue);
    queueData.forEach(q => uniqueWallets.add(q.payerAddress));
    console.log(`Found ${queueData.length} payer addresses in jukeboxQueue table`);

    // Get payer addresses from jukeboxHistory table
    const historyData = await db.select({ payerAddress: jukeboxHistory.payerAddress }).from(jukeboxHistory);
    historyData.forEach(h => uniqueWallets.add(h.payerAddress));
    console.log(`Found ${historyData.length} payer addresses in jukeboxHistory table`);

    console.log(`\n📊 Total unique wallet addresses found: ${uniqueWallets.size}`);

    // Check which accounts already exist
    const existingAccounts = await db.select({ walletAddress: accounts.walletAddress }).from(accounts);
    const existingWallets = new Set(existingAccounts.map(a => a.walletAddress));
    console.log(`Existing accounts in database: ${existingAccounts.length}`);

    // Filter out already existing accounts
    const newWallets = Array.from(uniqueWallets).filter(wallet => !existingWallets.has(wallet));
    console.log(`New wallet addresses to insert: ${newWallets.length}`);

    if (newWallets.length === 0) {
      console.log("✅ No new accounts to create");
      return;
    }

    // Insert new accounts in batches
    const batchSize = 100;
    let inserted = 0;

    for (let i = 0; i < newWallets.length; i += batchSize) {
      const batch = newWallets.slice(i, i + batchSize);
      const accountsToInsert = batch.map(walletAddress => ({ walletAddress }));
      
      await db.insert(accounts).values(accountsToInsert);
      inserted += batch.length;
      console.log(`✅ Inserted batch ${Math.ceil((i + 1) / batchSize)}: ${batch.length} accounts (${inserted}/${newWallets.length} total)`);
    }

    console.log(`\n🎉 Successfully created ${inserted} new accounts!`);

    // Verify the final count
    const finalCount = await db.select({ count: sql<number>`count(*)` }).from(accounts);
    console.log(`Total accounts in database: ${finalCount[0].count}`);

  } catch (error) {
    console.error("❌ Error populating accounts table:", error);
    throw error;
  }
}

// Run the script if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  populateAccountsTable()
    .then(() => {
      console.log("🏁 Account population script completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Account population script failed:", error);
      process.exit(1);
    });
}

export { populateAccountsTable };