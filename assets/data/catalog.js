/**
 * Hull geometry comes from Database/Ship (by ship ID). Costs are the base
 * CraftRecipes values before Focus. Sector payouts are base PvE rewards.
 * Shop grants follow GameStore.IapCatalog. Checkout owns the final price.
 */
window.UNBOUND_CATALOG = {
  ships: [
    {
      id: "craft_frigate",
      shipId: 17,
      tier: "TIER I",
      tierNum: 1,
      name: "Frigate",
      role: "Exploration",
      img: "assets/img/ships/f1s1.png",
      tagline: "Learn to turn, fire and dock around Hearthwell. A spare Frigate takes just Silver and Nano-Alloy to build.",
      stats: { engines: 2, barrels: 1, grid: 16 },
      craftCost: { credits: "2,400 Silver", scrap: "10 Nano-Alloy", ores: "No ore required" },
      zoneRec: "Blue space"
    },
    {
      id: "craft_scout",
      shipId: 901,
      tier: "TIER II",
      tierNum: 2,
      name: "Scout",
      role: "Reconnaissance",
      img: "assets/img/ships/poc_scout_901.png",
      tagline: "The Scout’s light frame lets you turn quickly. Slip through a gate and check the route before the rest of your crew jumps.",
      stats: { engines: 2, barrels: 1, grid: 16 },
      craftCost: { credits: "3,600 Silver", scrap: "18 Nano-Alloy", ores: "30 Ferrite · 16 Argent" },
      zoneRec: "Yellow space"
    },
    {
      id: "craft_vanguard_corvette",
      shipId: 71,
      tier: "TIER III",
      tierNum: 3,
      name: "Vanguard Corvette",
      role: "Skirmishing",
      img: "assets/img/ships/fns1.png",
      tagline: "The Corvette pairs three engines with bonuses to armor, shields and energy. Try a heavier combat fit on your first raid into Red space.",
      stats: { engines: 3, barrels: 3, grid: 18 },
      craftCost: { credits: "8,500 Silver", scrap: "40 Nano-Alloy", ores: "48 Argent · 28 Aurum" },
      zoneRec: "Red space"
    },
    {
      id: "craft_war_cruiser",
      shipId: 73,
      tier: "TIER IV",
      tierNum: 4,
      name: "Heavy War Cruiser",
      role: "Frontline defense",
      img: "assets/img/ships/fns6.png",
      tagline: "The four-engine cruiser has a larger fitting grid than the Corvette. Use the extra space to balance armor and shields for a fight at the gate.",
      stats: { engines: 4, barrels: 3, grid: 22 },
      craftCost: { credits: "22,000 Silver", scrap: "85 Nano-Alloy", ores: "75 Aurum · 40 Plasmite" },
      zoneRec: "Black space"
    },
    {
      id: "craft_abyss_dreadnought",
      shipId: 74,
      tier: "TIER V",
      tierNum: 5,
      name: "Abyssal Dreadnought",
      role: "Capital ship",
      img: "assets/img/ships/fns7.png",
      tagline: "The largest of the five shipyard hulls carries bonuses to both armor and shields. Set aside 50 Voidite Cores for the final build.",
      stats: { engines: 2, barrels: 3, grid: 24 },
      craftCost: { credits: "55,000 Silver", scrap: "160 Nano-Alloy", ores: "100 Plasmite · 50 Voidite" },
      zoneRec: "Black space"
    }
  ],

  frontiers: [
    {
      id: "Blue",
      name: "Blue space",
      count: 108,
      color: "#34b2ff",
      risk: "PvP disabled",
      pvpRule: "Other pilots cannot attack you. A knockdown still costs 5% equipment durability.",
      ores: ["Ferrite Ore"],
      bounty: "Pirate 120 Silver · 2 Nano-Alloy | Boss 900 Silver · 15 Nano-Alloy",
      cap: "100 pilots",
      img: "assets/img/scenery/blue_ringed_gas_giant.png",
      desc: "Start at Hearthwell in A1. Make a short mining run to Driftveil for Ferrite, hunt pirates and return to the Citadel to try your first build."
    },
    {
      id: "Yellow",
      name: "Yellow space",
      count: 112,
      color: "#ffc026",
      risk: "Knockdown PvP",
      pvpRule: "You keep your fitted modules after a knockdown. Equipment loses 8% durability and you can lose up to 10% of your ore.",
      ores: ["Argent Ore"],
      bounty: "Pirate 260 Silver · 4 Nano-Alloy | Boss 2,200 Silver · 28 Nano-Alloy",
      cap: "100 pilots",
      img: "assets/img/scenery/yellow_cracked_mining_moon.png",
      desc: "Look for Argent at Ivory Wake to finish a Scout or start a Corvette. Watch for hostile pilots on the way back to Blue space."
    },
    {
      id: "Red",
      name: "Red space",
      count: 76,
      color: "#ff3e44",
      risk: "Full-loot PvP",
      pvpRule: "Flagged pilots can attack. Destruction puts your fitted modules and cargo at risk, even if a pirate lands the final hit.",
      ores: ["Aurum Ore"],
      bounty: "Pirate 520 Silver · 7 Nano-Alloy | Boss 4,800 Silver · 50 Nano-Alloy",
      cap: "100 pilots",
      img: "assets/img/scenery/red_shattered_dreadnought.png",
      desc: "Aurum goes into the Vanguard Corvette and Heavy War Cruiser. Pick a return route before you start mining and keep a spare fit in storage."
    },
    {
      id: "Black",
      name: "Black space",
      count: 53,
      color: "#bc48ff",
      risk: "Open full-loot PvP",
      pvpRule: "Pilots can attack without flagging. Fitted modules and cargo are at risk. The Central PK Zone at J8–L10 also disables parties.",
      ores: ["Plasmite Crystal", "Voidite Core"],
      bounty: "Outer sectors · Pirate 1,600 Silver · 14 Nano-Alloy | Boss 12,000 Silver · 95 Nano-Alloy",
      cap: "100 pilots",
      img: "assets/img/scenery/black_dead_necropolis_planet.png",
      desc: "Both resources for the Abyssal Dreadnought come from Black space. Hunt bosses for Voidite or try mining it in the central sector."
    }
  ],

  banners: [
    {
      id: "banner_silver_frontier",
      name: "Frontier Surplus Cache",
      currency: "Silver",
      cost1x: "3,200 Silver",
      cost10x: "28,800 Silver",
      pity: "T3 module or T1–T3 hull within 20 pulls",
      img: "assets/img/npcs/npc_forge_master.png",
      desc: "Spend Silver for a chance at modules or a Frigate, Scout or Vanguard Corvette. A T3 module or any hull resets the counter."
    },
    {
      id: "banner_gold_arsenal",
      name: "Sovereign Arsenal",
      currency: "Gold",
      cost1x: "60 Gold",
      cost10x: "540 Gold",
      pity: "Masterpiece roll within 30 pulls",
      img: "assets/img/npcs/npc_grand_broker.png",
      desc: "Draw T3–T6 modules. The Masterpiece pool includes high-tier armor, drives, shields and the Heavy Railgun."
    },
    {
      id: "banner_gold_armada",
      name: "Sovereign Armada",
      currency: "Gold",
      cost1x: "120 Gold",
      cost10x: "1,080 Gold",
      pity: "T3–T5 hull roll within 30 pulls",
      img: "assets/img/npcs/npc_shipyard_admiral.png",
      desc: "Each draw grants an Armada Crest alongside a module or hull roll. Exchange 45 Crests for a Heavy War Cruiser or 90 for an Abyssal Dreadnought."
    }
  ],

  shopBundles: [
    {
      sku: "citadel_pack_starter",
      title: "Frontier Starter Pack",
      inAppUsd: 1.99,
      priceUsd: 1.39,
      discountPct: 30,
      badge: "ONE PER ACCOUNT",
      highlight: false,
      icon: "assets/img/ships/poc_scout_901.png",
      gold: 180,
      seals: 30,
      perks: [
        "T2 Scout hull",
        "7 days of Citadel Premium",
        "180 Gold and 30 Sovereign Seals",
        "50,000 Silver and 150 Nano-Alloy",
        "5 T3 Repair Kits"
      ]
    },
    {
      sku: "citadel_vip_pass_30d",
      title: "30-Day Citadel Premium Pass",
      inAppUsd: 14.99,
      priceUsd: 10.49,
      discountPct: 30,
      badge: "30 DAYS",
      highlight: true,
      icon: "assets/img/scenery/citadel_dyson_halo.png",
      gold: 0,
      seals: 180,
      perks: [
        "30 days of Citadel Premium",
        "4% market tax and 1,000 daily Focus",
        "180 Sovereign Seals and 25,000 Silver",
        "Sovereign livery",
        "5 T2 Repair Kits"
      ]
    },
    {
      sku: "citadel_pack_commander",
      title: "Armada Commander Bundle",
      inAppUsd: 29.99,
      priceUsd: 20.99,
      discountPct: 30,
      badge: "ONE PER ACCOUNT",
      highlight: false,
      icon: "assets/img/ships/fns1.png",
      gold: 1200,
      seals: 240,
      perks: [
        "T3 Vanguard Corvette hull",
        "30 days of Citadel Premium and Sovereign livery",
        "1,200 Gold and 240 Sovereign Seals",
        "180,000 Silver and 500 Nano-Alloy",
        "10 T4 Repair Kits"
      ]
    }
  ],

  goldPacks: [
    { sku: "citadel_gold_60", title: "Pouch of Gold", inAppUsd: 0.99, priceUsd: 0.69, discountPct: 30, baseGold: 60, repeatBonus: 0, seals: 10, badge: "60 GOLD" },
    { sku: "citadel_gold_300", title: "Cache of Gold", inAppUsd: 4.99, priceUsd: 3.49, discountPct: 30, baseGold: 300, repeatBonus: 30, seals: 50, badge: "300 GOLD" },
    { sku: "citadel_gold_600", title: "Stronghold Chest", inAppUsd: 9.99, priceUsd: 6.99, discountPct: 30, baseGold: 600, repeatBonus: 90, seals: 110, badge: "600 GOLD" },
    { sku: "citadel_gold_1500", title: "Citadel Vault", inAppUsd: 24.99, priceUsd: 17.49, discountPct: 30, baseGold: 1500, repeatBonus: 300, seals: 280, badge: "1,500 GOLD", popular: false },
    { sku: "citadel_gold_3200", title: "Warlord Treasury", inAppUsd: 49.99, priceUsd: 34.99, discountPct: 30, baseGold: 3200, repeatBonus: 800, seals: 600, badge: "3,200 GOLD" },
    { sku: "citadel_gold_6500", title: "Sovereign Mint", inAppUsd: 99.99, priceUsd: 69.99, discountPct: 30, baseGold: 6500, repeatBonus: 1950, seals: 1300, badge: "6,500 GOLD" }
  ],

  // The homepage uses its article reader for evergreen guides.
  news: [
    {
      id: "first-flight",
      date: "Guide 01",
      tag: "First flight",
      title: "From Hearthwell to Driftveil",
      excerpt: "Practice your first jump and bring back Ferrite on a short trip through Blue space.",
      img: "assets/img/scenery/citadel_dyson_halo.png",
      body: [
        "Leave Hearthwell at A1 through the east gate to Driftveil at B1. You can take the west gate straight home.",
        "Try a turn at speed, then practice lining up a shot on a pirate. Other pilots cannot attack you in Blue space, so you can take your time learning the controls.",
        "Mine Ferrite before heading home. For a longer loop, fly south to Glacierspan, west to Frosthold and north to Hearthwell. All four sectors are Blue."
      ]
    },
    {
      id: "build-a-scout",
      date: "Guide 02",
      tag: "Shipyard",
      title: "Build a Scout with Silver",
      excerpt: "Gather two kinds of ore and turn your first mining trips into a faster ship.",
      img: "assets/img/ships/poc_scout_901.png",
      body: [
        "Open the Scout recipe at the Citadel Foundry. Check the shipyard requirements before setting out to collect materials.",
        "The base recipe takes 3,600 Silver, 18 Nano-Alloy, 30 Ferrite and 16 Argent. Hunt pirates for Silver and Nano-Alloy and mine Ferrite in Blue space.",
        "For Argent, fly east from Glint Wake at C4 to Ivory Wake at D4. That jump crosses into Yellow space. Watch for flagged pilots while mining and head west to return to Blue space."
      ]
    },
    {
      id: "full-loot",
      date: "Guide 03",
      tag: "Survival",
      title: "What to store before a raid",
      excerpt: "Keep a second set of modules at the Citadel before crossing into full-loot territory.",
      img: "assets/img/keyart/warfare_banner.jpg",
      body: [
        "Move spare modules into station storage before entering Red or Black space. A wreck can cost you fitted equipment and cargo, even if you were only hunting pirates.",
        "Check the gates on both ends of your route. Decide how much ore is worth a return trip before your hold starts to fill.",
        "In Black space, pilots can attack without flagging. If you travel with friends, plan a meeting point outside the Central PK Zone. Parties are disabled inside."
      ]
    }
  ],

  faqs: [
    {
      q: "Do I need an internet connection?",
      a: "Yes. You need to be online to fly in the shared world, trade at a Citadel or play with other pilots."
    },
    {
      q: "Where can I learn to fly without fighting other players?",
      a: "Start in Blue space around Hearthwell. Other pilots cannot attack you there, but pirates can still damage your ship."
    },
    {
      q: "What happens when I lose a fight?",
      a: "Blue and Yellow knockdowns wear down your equipment. In Yellow you can also lose up to 10% of your ore. In Red and Black, your fitted modules and cargo are at risk. Store spare equipment before you leave."
    },
    {
      q: "Can I build ships without buying Gold?",
      a: "Yes. All five shipyard hulls have crafting recipes that use Silver and Nano-Alloy. The Scout and larger ships also require ore. Check the Foundry for each recipe and its requirements."
    },
    {
      q: "What if a Web Shop purchase is missing?",
      a: "Check the pilot account used at checkout. If the purchase is still missing, contact Support with your order reference, pilot name and purchase date. Keep passwords and card details private."
    },
    {
      q: "How do I request account deletion?",
      a: "Choose “Delete my account and data” in the Support Center and include your username or account ID. Review the Privacy Policy before submitting a request. Account deletion is permanent."
    }
  ]
};
