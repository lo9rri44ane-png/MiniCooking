export function withHistoricalPropMetadata(level){
 // The frozen v17 fixture includes the retired bag expansion from level 11 onward.
 if(level.id<11)return level;
 return {...level,availableProps:[...level.availableProps,'ad-slot'],
  introductions:level.id===11?[...level.introductions,'ad-slot']:level.introductions};
}
