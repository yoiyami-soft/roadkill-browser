/**
 * data/ のJSONを読み込み、型付きのコンテンツとしてまとめる。
 * JSONの形が正しいことは scripts/validate-data.mjs とテストで確かめる。
 */
import characters from '../../data/characters/characters.json';
import companions from '../../data/companions/companions.json';
import voices from '../../data/companions/voices.json';
import companionEvents from '../../data/events/companions.json';
import truthEvents from '../../data/events/truth.json';
import taleEvents from '../../data/events/tales.json';
import tales from '../../data/tales/tales.json';
import fragments from '../../data/fragments/fragments.json';
import perks from '../../data/traits/perks.json';
import scarData from '../../data/traits/scars.json';
import conditions from '../../data/conditions/conditions.json';
import endings from '../../data/endings/endings.json';
import enemies from '../../data/enemies/enemies.json';
import escapeData from '../../data/escape/escape.json';
import homeEvents from '../../data/events/home.json';
import highwayEvents from '../../data/events/highway.json';
import hospitalEvents from '../../data/events/hospital.json';
import hurtEvents from '../../data/events/hurt.json';
import nightEvents from '../../data/events/night.json';
import streetEvents from '../../data/events/street.json';
import marchEvents from '../../data/events/march.json';
import posterEvents from '../../data/events/posters.json';
import markEvents from '../../data/events/marks.json';
import doubtEvents from '../../data/events/doubt.json';
import oddEvents from '../../data/events/odd.json';
import humanEvents from '../../data/events/humans.json';
import industrialEvents from '../../data/events/industrial.json';
import rainEvents from '../../data/events/rain.json';
import resEvents from '../../data/events/residential.json';
import riverEvents from '../../data/events/river.json';
import callEvents from '../../data/events/calls.json';
import raidEvents from '../../data/events/raids.json';
import shadeEvents from '../../data/events/shades.json';
import schoolEvents from '../../data/events/school.json';
import shopEvents from '../../data/events/shopping.json';
import stationEvents from '../../data/events/station.json';
import items from '../../data/items/items.json';
import locations from '../../data/locations/locations.json';
import prologue from '../../data/text/prologue.json';
import help from '../../data/text/help.json';
import materials from '../../data/materials/materials.json';
import qBus from '../../data/quests/q_bus.json';
import qDelivery from '../../data/quests/q_delivery.json';
import garage from '../../data/quests/q_garage.json';
import qFactory from '../../data/quests/q_factory.json';
import qFather from '../../data/quests/q_father.json';
import qGas from '../../data/quests/q_gas.json';
import qHospital from '../../data/quests/q_hospital.json';
import qRiver from '../../data/quests/q_river.json';
import qSchool from '../../data/quests/q_school.json';
import qStation from '../../data/quests/q_station.json';
import recipes from '../../data/recipes/recipes.json';
import clinicData from '../../data/clinic/clinic.json';
import newsData from '../../data/news/news.json';
import shopData from '../../data/shop/shop.json';
import combatText from '../../data/text/combat.json';
import story from '../../data/text/story.json';
import tutorialData from '../../data/tutorial/tutorial.json';
import world from '../../data/world_changes/world_changes.json';
import { scarEvents } from './scars';
import type {
  CalamityDef,
  CharacterDef,
  CompanionDef,
  CompanionVoice,
  ConditionDef,
  Content,
  EndingDef,
  EnemyDef,
  EscapeRouteDef,
  EventDef,
  FragmentDef,
  ItemDef,
  PerkDef,
  ScarData,
  LocationDef,
  LootPoolDef,
  MaterialDef,
  PartDef,
  QuestDef,
  RaidDef,
  RecipeDef,
  ClinicDef,
  NewsDef,
  ShopDef,
  TaleDef,
  TutorialDef,
  VehicleDef,
  WorldChangeDef,
} from './types';


function as<T>(value: unknown): T {
  return value as T;
}

/** クエストのファイル（部品の順に並べる必要はない。抽選は部品ごとに行う） */
const QUEST_FILES = [garage, qHospital, qDelivery, qBus, qGas, qStation, qSchool, qFactory, qRiver, qFather];

export const CONTENT: Content = {
  characters: as<CharacterDef[]>(characters),
  items: as<ItemDef[]>(items),
  materials: as<MaterialDef[]>(materials),
  recipes: as<RecipeDef[]>(recipes),
  conditions: as<ConditionDef[]>(conditions),
  enemies: as<EnemyDef[]>(enemies),
  events: [
    ...as<EventDef[]>(resEvents),
    ...as<EventDef[]>(shadeEvents),
    ...as<EventDef[]>(callEvents),
    ...as<EventDef[]>(raidEvents),
    ...as<EventDef[]>(shopEvents),
    ...as<EventDef[]>(stationEvents),
    ...as<EventDef[]>(humanEvents),
    ...as<EventDef[]>(hurtEvents),
    ...as<EventDef[]>(nightEvents),
    ...as<EventDef[]>(streetEvents),
    ...as<EventDef[]>(marchEvents),
    ...as<EventDef[]>(posterEvents),
    ...as<EventDef[]>(markEvents),
    ...as<EventDef[]>(doubtEvents),
    ...as<EventDef[]>(oddEvents),
    ...as<EventDef[]>(schoolEvents),
    ...as<EventDef[]>(industrialEvents),
    ...as<EventDef[]>(riverEvents),
    ...as<EventDef[]>(homeEvents),
    ...as<EventDef[]>(hospitalEvents),
    ...as<EventDef[]>(highwayEvents),
    ...as<EventDef[]>(rainEvents),
    ...as<EventDef[]>(companionEvents),
    ...as<EventDef[]>(truthEvents),
    ...as<EventDef[]>(taleEvents),
    ...QUEST_FILES.flatMap((f) => as<EventDef[]>(f.events)),
    ...as<EventDef[]>(escapeData.events),
    ...scarEvents(as<ScarData>(scarData)),
  ],
  quests: QUEST_FILES.map((f) => as<QuestDef>(f.quest)),
  parts: as<PartDef[]>(world.parts),
  locations: as<LocationDef[]>(locations.locations),
  lootPools: as<LootPoolDef[]>(locations.lootPools),
  worldChanges: as<WorldChangeDef[]>(world.worldChanges),
  rain: world.rain,
  calamities: as<CalamityDef[]>(world.calamities),
  endings: as<EndingDef[]>(endings),
  vehicles: as<VehicleDef[]>(escapeData.vehicles),
  escapeRoutes: as<EscapeRouteDef[]>(escapeData.routes),
  raid: as<RaidDef>(escapeData.raid),
  companions: as<CompanionDef[]>(companions),
  voices: as<Record<string, CompanionVoice>>(voices),
  fragments: as<FragmentDef[]>(fragments),
  tales: as<TaleDef[]>(tales),
  perks: as<PerkDef[]>(perks),
  scars: as<ScarData>(scarData),
  shop: as<ShopDef>(shopData),
  clinic: as<ClinicDef>(clinicData),
  news: as<NewsDef[]>(newsData),
  combatText: as<Content['combatText']>(combatText),
  text: as<Content['text']>({ ...story, prologue, help }),
};

/**
 * チュートリアル専用のコンテンツ（GDD C149）：部品1つ・活路1本だけの、小さなゲーム。
 * 道具・敵・場所・文章は本編と同じ物を使い、くじで起きること（災厄・崩壊・ニュース・事件など）は全部外す
 */
export const TUTORIAL: Content = ((): Content => {
  const t = as<TutorialDef>(tutorialData);
  const rooms = CONTENT.text.safehouse.rooms;
  return {
    ...CONTENT,
    tutorial: t,
    characters: [t.character],
    quests: [t.quest],
    parts: CONTENT.parts.filter((p) => p.id === t.quest.partId),
    events: t.events,
    worldChanges: [],
    calamities: [],
    tales: [],
    news: [],
    // 応え方は「おかえり」→「お風呂、わいてるよ」。前ぶれの文も1つに決めて、説明と食いちがわないようにする
    enemies: CONTENT.enemies.map((e) => {
      if (e.id !== 'EN01' || !e.echo) return e;
      const { sign } = e.narration;
      return {
        ...e,
        drop: [],
        wound: undefined,
        nightmare: undefined,
        echo: { ...e.echo, answer: { ...e.echo.answer, fixed: [0, 2] } },
        narration: { ...e.narration, sign: { ...sign, bite: sign.bite?.slice(0, 1), echo: sign.echo?.slice(0, 1) } },
      };
    }),
    locations: CONTENT.locations.map((l) => ({ ...l, arrivals: undefined, lines: undefined })),
    text: {
      ...CONTENT.text,
      notebook: t.notebook,
      combatEnd: { ...CONTENT.text.combatEnd, fled: t.fled },
      safehouse: { ...CONTENT.text.safehouse, rooms: { ...rooms, garage: { ...rooms.garage, ready: t.garageReady } } },
    },
  };
})();

/** id から定義を引く。見つからなければ例外（データの不備はすぐ分かるように） */
export function byId<T extends { id: string }>(list: readonly T[], id: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`定義が見つかりません: ${id}`);
  return found;
}
