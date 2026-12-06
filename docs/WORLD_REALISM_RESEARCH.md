# World realism research notes

**Scope:** mixed woodland, waterfall, terrain collision, and settlement presentation. These sources informed the current implementation; they are not claims that the island's full ecology or hydrology is simulated.

## Sources and application

1. **U.S. Geological Survey — [Spectacular waterfalls are an often-hidden gem of Yellowstone National Park](https://www.usgs.gov/observatories/yvo/news/spectacular-waterfalls-are-often-hidden-gem-yellowstone-national-park).** The USGS describes waterfalls where more resistant rock forms a ledge above less resistant material and where falling water creates a plunge pool. This informed the waterfall's visible rock lip/face, falling curtain, surrounding stones, and pool at the base.
2. **Scheingross & Lamb, CaltechAUTHORS / Journal of Geophysical Research — [A Mechanistic Model of Waterfall Plunge Pool Erosion into Bedrock](https://authors.library.caltech.edu/84105/).** The study models particle-impact abrasion in plunge pools and how sediment/deposition affects erosion. The game does **not** implement that erosion model; the reference motivated a distinct plunge pool and rocky bed rather than a flat water plane.
3. **Three.js — [InstancedMesh documentation](https://threejs.org/docs/pages/InstancedMesh.html).** Instancing shares geometry and material while supporting per-instance transforms and colors. The forest uses this for repeated trunks, branches, crowns, palms, and ground rocks to keep a denser canopy within a modest number of draw calls.

## Woodland and seasonal-cycle boundaries

The authored island uses a tropical, roughly 12° south lighting latitude and has palms and monsoon-like weather. Its canopy therefore favors lowland palms and uses a stylized upland mix of miombo-like broadleaf trees, acacias, wild figs, and baobabs instead of temperate oaks, maples, birches, or elms. The four 21-day phases represent a compressed wet-season flush, mature wet canopy, dry transition, and dry-season cycle. Species retain different colors and leaf coverage: palms and figs stay mostly evergreen, while baobabs become nearly leafless in the dry phase. This is an authored gameplay cycle, not a site-specific phenology forecast; a future region-accurate pass should choose a named real-world island analogue before describing individual species as native.

## Implementation boundaries

- Tree collisions are trunk-sized circles; boulders and fence/home walls use simple collision shapes. These are gameplay approximations, not full rigid-body physics.
- Gates are openable by the interaction control and their collision segment is disabled while open; low fence sections can also be cleared by the existing jump arc.
- The waterfall is a visual stepped cascade with a moving water surface, mist, rocks, and a plunge pool. A narrow surface outflow traces downhill toward the Veilwater Spring. It is not a particle-based fluid or erosion simulation.
- Clan households are represented by named resident roles, open-door family dwellings, work sites, patrol loops, perimeter timber fences/gates, and night-lit communal hearths. The settlements are not claimed as a documentary recreation of a specific culture.
