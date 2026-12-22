# LittleCity · 小城故事

LittleCity is an offline, single-player isometric city-building game. Build a town, manage production chains, research technology and respond to emergencies. The game runs from a single HTML file and uses Canvas 2D for its artwork and animation.

The game interface is in Simplified Chinese.

## Getting started

1. Open `index.html` in a modern browser; Chrome or Edge is recommended.
2. Build roads and connected housing to grow the population.
3. Build farmland, invest funds in crops and harvest goods.
4. Connect a commercial building to a road, restock it with goods and collect its revenue after the operating cycle.
5. Build and hire civic facilities to raise the population cap, unlock research and manage the city.

A new game starts with **3,000 yuan**, **30 goods** and four developed plots. Buildings unlock through population and require sufficient funds. There is no stamina or player XP system.

## Controls and interface

- **Left-click** a tile or building to build, select or inspect it.
- **Drag** empty space to move the camera; use the **mouse wheel** to zoom.
- **Shift + click** allows continuous road and sidewalk construction; terrain tools also support continuous use.
- Press **R** while placing a rotatable building, or use the rotate button in its panel.
- **Right-click / Esc** cancels the current action.
- Open **图鉴** (Codex) for building descriptions, mechanics and emergency rules. Search covers buildings and guides.
- Open **科技** (Technology) to manage research, **事件** (Events) for emergencies, and **存档** (Saves) for save management.

## Economy and construction

The city shares three resources: **funds** (yuan), **goods** and **gold**. Housing produces rent, farms and transport produce goods, shops turn goods into funds, and factories consume both goods and funds to produce more goods.

Building prices are based on their role. For housing, commerce, gray industry, transport and factories, base pricing targets roughly **40–50 cycles of estimated net returns**, depending on the population unlock. The pricing model values one good at **0.5 yuan**; this is an estimate for balancing, not an exchange action available to the player. Civic base construction cost is **100 yuan per point of base population capacity**, with a separate hiring fee. Construction discounts and local or technology effects can change actual results. Selling a building refunds **60% of its current construction cost**.

The map contains **12 × 12 plots**, each 24 × 24 tiles. Expansion starts at 1,000 yuan, doubles with each purchase and is capped at 2 million yuan. Population requirements rise with expansion progress and are adjusted for partial plots. New plots must adjoin owned land; expanding across the river requires a bridge.

### Roads, land and water

Housing, commerce, most civic buildings and factories need access to roads; sidewalks can connect buildings to a road network. Road access and hiring are separate requirements for civic effects. Roads can cross the railway; rail stations must be adjacent to it.

Farmland does **not** need road access. Fisheries occupy water tiles. Ports must be built on shallow water and connected to roads. Land reclamation and returning land to water cost 150 yuan per tile before technology effects, and cannot be used under buildings or on protected railway and ocean tiles. A bridge is placed by selecting land endpoints on opposite banks; its cost depends on its length.

### Housing and population

Connected residences provide population and periodically produce rent. Hired, connected civic buildings provide population capacity. New housing is checked against **gross housing population** before gray-industry population penalties; removing capacity can leave a city over its cap and prevent further housing construction.

Population unlock requirements extend toward **10,000 residents** for the most advanced buildings. Housing does not currently provide a housing-to-housing rent aura; some residences do improve nearby commercial revenue. Schools provide a local housing rent bonus.

### Farms and fisheries

Each farm or fishery accepts 1–200 yuan by default. One yuan produces **2 goods**, with a base growth time of 30 seconds per yuan, minimum one minute. Agriculture research can raise yield, shorten growth and increase the investment limit.

Crops wilt after twice their growth time unless the player purchases **Jinkela** fertilizer for an extra 10% of the seed cost. Wilted crops can be plowed for a 5-yuan refund. Fisheries use fish fry and do not wilt.

### Commercial buildings

Connected shops and entertainment buildings consume goods when restocked, then pay funds after their operating cycle. Their cycle is affected by connected housing population nearby: every 100 residents reduce the cycle by 1%, up to 30%. The population-check radius grows with building size: **2 / 3 / 5 / 7 tiles** for 1×1 / 2×2 / 3×3 / 4×4 buildings. This reduction combines multiplicatively with the relevant technology effect.

Commercial buildings can be upgraded after **30 / 80 / 160** completed and collected cycles. Each level doubles goods consumption, while revenue per good increases by **10% / 20% / 30%** over level 1. Upgrades are free once the cycle requirement is met, or can be purchased early for **5 / 10 / 20 gold**. Collect an operating building's current cycle before upgrading it. The State Tax Bureau can upgrade eligible shops within its service area in one action without spending gold.

The **Technology Tower** bases its special revenue bonus on the lowest completed research tier among all five technology branches. At tiers 1 / 2 / 3, its level-1 base revenue is **4 / 7 / 12 yuan per good**; before all branches reach tier 1, it is 2 yuan per good. Research in progress does not count.

Selected shops and the unlicensed night market also receive a separate local crowd **revenue** bonus. Housing-to-housing and commercial-to-commercial auras are currently disabled; other local effects are listed in the Codex.

### Factories and gray industry

Factories consume goods and funds, then deliver goods. Valuing goods at 0.5 yuan, their base output value is approximately **1.5× / 4× / 8×** input value for 2×2 / 3×3 / 4×4 factories respectively. Some receive additional output from nearby industry-chain partners. Production and technology effects use the actual goods quantities, not the balancing valuation.

Gray industries consume relatively few goods and provide high income, but reduce city population. Their penalties do not free capacity for new housing. Connected, operating gray industries can provide specific effects; consult the Codex for the current details.

### Civic services and one-click actions

Build, connect and hire the relevant facility to use its services. Department one-click actions apply within **30 tiles between building footprints**, not citywide. Eligible target buildings must meet their normal conditions.

| Facility | One-click services |
|---|---|
| Agriculture Bureau | Sow idle farms and fisheries; clear wilted farms first with the usual 5-yuan refund; harvest mature crops and fish |
| State Tax Bureau | Collect ready commercial and gray-industry revenue; upgrade eligible commercial buildings |
| Industry Bureau | Start idle factories; collect ready factory output |
| Civil Affairs Bureau | Collect ready housing rent |
| Transport Bureau | Restock idle shops and gray industries, and start idle factories |

Departments start with a **30-minute** action cooldown, reducible by technology and eligible buildings, with a one-minute minimum. Agriculture sowing and harvesting, and Industry Bureau starting and collecting, have separate cooldowns. Bulk shop upgrades are free and have no cooldown. The Agriculture Bureau's sowing action requires enough funds for all selected plots after wilted-crop refunds; fertilizer applies only to farmland.

### Research

A hired university connected to the road network provides access to technology. Agriculture, Commerce, Industry and Livelihood also require their corresponding hired, connected bureau; the Research branch uses the university. Each branch can research one project at a time, and different branches can research in parallel. Completed technology effects apply **citywide**.

| Tier | Base cost for level 1 | Higher levels | Base duration |
|---|---:|---|---|
| 1 | 80,000 yuan | 160,000 / 240,000 yuan for levels 2 / 3 | 10 minutes per target level |
| 2 | 150,000 yuan | 300,000 yuan for level 2 | 10 minutes per target level |
| 3 | 250,000 yuan | One level | 10 minutes |

Research discounts and time reductions apply where available. The in-game technology panel lists effects, prerequisites and actual current prices.

### Emergencies and gold

Crime, medical needs, fires and traffic accidents have **independent timers**. Police stations, hospitals, fire stations and the Transport Bureau respectively respond when hired and road-connected. Each type can have at most one active incident, with **8 minutes** to respond.

- Crime and medical needs start at a 30-minute interval, reduced by one minute per 50 residents, to a 5-minute minimum.
- Fire starts at 30 minutes, reduced by one minute per 10 buildings, to a 10-minute minimum. Housing, shops, gray industry, factories, civic buildings and transport count; roads, decorations, farms and fisheries do not.
- Traffic accidents occur at a random interval of 18–30 minutes.

Any eligible facility can be dispatched regardless of distance. Success is 100% within 8 tiles, falls by 2 percentage points per additional tile and is at least 10%. Each facility has its own response cooldown: 18 minutes initially, reduced by 2 minutes for each additional eligible facility of the same type, to a 6-minute minimum. Failed incidents remain active until resolved or expired.

There are six severity levels. Higher levels unlock as funds or goods increase; expired incidents deduct resources according to severity. If funds are below 5,000 yuan **or** goods are below 1,000, expiration is exempt from penalties. At the extreme level, crime and fire deduct 12% of each resource, while medical and traffic incidents deduct 10%. The Events panel and Codex show the current rules and values.

Successful facility dispatches award gold. Gold can immediately resolve an incident, bypass commercial-upgrade cycle requirements, or shorten an eligible production, growth, research or service cooldown by up to five minutes per gold. Paying gold to resolve an incident does not award a dispatch reward.

## Saving

The game uses browser `localStorage`, saves after most actions and auto-saves every five minutes. The Saves panel provides the current auto-save, three save slots, and a built-in developed-city save.

Use **Export** and **Load** in the Saves panel to move a JSON save between browsers or computers. In supported browsers, **Choose save folder** can also mirror the auto-save and slots as JSON files in a folder you select. The browser may ask you to reconnect that folder in a later session. Only saves matching the fixed 12×12 map can be loaded.

For a sample city, open `index.html#demo` when there is no existing auto-save. `index.html#max` opens the built-in developed-city preview.

## Development

- `node tools/smoke.mjs` runs the headless game-mechanics smoke test.
- `node tools/shot.mjs <url> <out.png> [w] [h] [scale] [js expression]` uses headless Edge for screenshots and runtime checks.
- `tools/export_save.html` provides a browser-based save export utility.

`index.html` contains the game interface, data, logic and Canvas rendering. `preview.png` is a local preview image.
