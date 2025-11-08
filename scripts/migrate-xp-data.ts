import { eq, sql, sum } from "drizzle-orm";
import { db } from "../server/db";
import { accounts, inventoryItems, xpTotals } from "../shared/schema";

async function migrateXpData() {
  console.log("⚡ Starting XP data migration from inventory_items to xp_totals...");

  try {
    // 1. Find all XP items in inventory_items table
    console.log("🔍 Finding XP items in inventory_items table...");
    const xpItems = await db
      .select({
        accountId: inventoryItems.accountId,
        walletAddress: inventoryItems.walletAddress,
        quantity: inventoryItems.quantity,
        itemId: inventoryItems.itemId,
        itemType: inventoryItems.itemType,
      })
      .from(inventoryItems)
      .where(eq(inventoryItems.itemType, 'xp'));

    console.log(`Found ${xpItems.length} XP items in inventory_items table`);

    if (xpItems.length === 0) {
      console.log("✅ No XP items found to migrate. Creating empty XP records for all accounts...");
      
      // Create XP records for all existing accounts with 0 XP
      const allAccounts = await db.select({ id: accounts.id }).from(accounts);
      console.log(`Creating XP records for ${allAccounts.length} accounts...`);

      // Check which accounts already have XP records
      const existingXpAccounts = await db.select({ accountId: xpTotals.accountId }).from(xpTotals);
      const existingAccountIds = new Set(existingXpAccounts.map(x => x.accountId));
      
      const newXpRecords = allAccounts
        .filter(account => !existingAccountIds.has(account.id))
        .map(account => ({
          accountId: account.id,
          total: 0,
        }));

      if (newXpRecords.length > 0) {
        await db.insert(xpTotals).values(newXpRecords);
        console.log(`✅ Created ${newXpRecords.length} new XP records with 0 total`);
      } else {
        console.log("✅ All accounts already have XP records");
      }

      return;
    }

    // 2. Aggregate XP by account_id (in case there are multiple XP entries per account)
    console.log("📊 Aggregating XP totals by account...");
    const xpAggregation = new Map<string, number>();

    for (const item of xpItems) {
      if (!item.accountId) {
        console.warn(`⚠️ Skipping XP item with null account_id for wallet ${item.walletAddress}`);
        continue;
      }
      
      const currentTotal = xpAggregation.get(item.accountId) || 0;
      xpAggregation.set(item.accountId, currentTotal + item.quantity);
    }

    console.log(`Aggregated XP for ${xpAggregation.size} unique accounts`);

    // 3. Check existing XP records
    console.log("🔍 Checking existing XP records...");
    const existingXpRecords = await db.select().from(xpTotals);
    const existingAccountIds = new Set(existingXpRecords.map(x => x.accountId));
    console.log(`Found ${existingXpRecords.length} existing XP records`);

    // 4. Insert or update XP totals
    let inserted = 0;
    let updated = 0;

    for (const [accountId, totalXp] of xpAggregation) {
      if (existingAccountIds.has(accountId)) {
        // Update existing record
        await db
          .update(xpTotals)
          .set({ 
            total: totalXp,
            lastUpdated: sql`NOW()`
          })
          .where(eq(xpTotals.accountId, accountId));
        updated++;
        console.log(`📝 Updated XP for account ${accountId}: ${totalXp} XP`);
      } else {
        // Insert new record
        await db.insert(xpTotals).values({
          accountId,
          total: totalXp,
        });
        inserted++;
        console.log(`✨ Created XP record for account ${accountId}: ${totalXp} XP`);
      }
    }

    // 5. Create XP records for accounts that don't have any XP items
    console.log("🔍 Creating XP records for accounts without XP...");
    const allAccounts = await db.select({ id: accounts.id }).from(accounts);
    const allAccountIds = new Set(allAccounts.map(a => a.id));
    const accountsWithXp = new Set([...xpAggregation.keys(), ...existingAccountIds]);
    
    const accountsWithoutXp = allAccounts.filter(a => !accountsWithXp.has(a.id));
    
    if (accountsWithoutXp.length > 0) {
      const zeroXpRecords = accountsWithoutXp.map(account => ({
        accountId: account.id,
        total: 0,
      }));
      
      await db.insert(xpTotals).values(zeroXpRecords);
      console.log(`✅ Created ${zeroXpRecords.length} XP records with 0 total`);
    }

    // 6. Verification
    console.log("\n🔍 Verification: Checking XP migration results...");
    const finalXpCount = await db.execute(sql`SELECT COUNT(*) as count FROM xp_totals`);
    const totalAccountsCount = await db.execute(sql`SELECT COUNT(*) as count FROM accounts`);
    
    console.log(`Total accounts: ${totalAccountsCount.rows[0].count}`);
    console.log(`Total XP records: ${finalXpCount.rows[0].count}`);
    console.log(`XP records inserted: ${inserted}`);
    console.log(`XP records updated: ${updated}`);

    if (parseInt(finalXpCount.rows[0].count) === parseInt(totalAccountsCount.rows[0].count)) {
      console.log("✅ All accounts have XP records!");
    } else {
      console.warn("⚠️ Some accounts are missing XP records");
    }

    console.log("\n🎉 XP data migration completed successfully!");

  } catch (error) {
    console.error("❌ Error during XP migration:", error);
    throw error;
  }
}

// Run the script if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateXpData()
    .then(() => {
      console.log("🏁 XP migration script completed successfully");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 XP migration script failed:", error);
      process.exit(1);
    });
}

export { migrateXpData };