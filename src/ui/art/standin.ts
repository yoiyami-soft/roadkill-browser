/**
 * あとから足した場面と敵の、代わりの絵（GDD C78）。左が新しい絵のid、右が代わりに使う絵のid。
 * いまは、ホームセンターの分（homecenter・seller・carpenter）だけが、専用の絵を待っている。ほかは、絵が読めるまでの、コードで描いた絵を選ぶときに使う。
 * これから絵のない場面や敵を足すときも、ここに書いておけば、assets/ に同じ名前のファイルを置いた時に1枚ずつ切りかわる。
 *   場面：assets/scenes/scene_（id）.png（夜は _night。夜の絵がない場面は、昼の絵を暗くして使う）
 *   敵　：assets/enemies/enemy_（id）.png と、倒れた絵 enemy_down_（id）.png（別々に届いてよい）
 */
export const SCENE_STANDIN: Readonly<Record<string, string>> = {
  recordshop: 'photoshop',
  firehouse: 'depot',
  checkpoint: 'highway',
  partsroom: 'factory',
  tireshop: 'garage',
  yukiehouse: 'residential',
  workshop: 'factory',
  convenience: 'shopping',
  clinic: 'ward',
  homecenter: 'depot',
};

export const ENEMY_STANDIN: Readonly<Record<string, string>> = {
  mother: 'homecomer',
  manager: 'giant',
  father: 'homecomer',
  busdriver: 'driver',
  swarm_gas: 'swarm',
  swarm_platform: 'swarm',
  levee: 'swarm',
  // 呼ぶ者（去った仲間）。専用の絵は2026-12-27に届いた
  sayuri: 'nurse',
  gen: 'homecomer',
  chizuru: 'clerk',
  otsuka: 'homecomer',
  makoto: 'courier',
  mio: 'student',
  kato: 'guard',
  ritsu: 'commuter',
  // 郊外のホームセンター（実演販売員・日曜大工）
  seller: 'clerk',
  carpenter: 'homecomer',
};
