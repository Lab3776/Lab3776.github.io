/* うちてりあ セーブデータ検証・移行ユーティリティ
   ブラウザでは window.UchiteriaSave、Node では module.exports として使える。
   セーブ形式は localStorage キー ningiyou-no-ouchi-save-v2 の中身。
   stageVersion 未設定の旧7段階セーブは、読み込み時に新10段階へ自動移行する。 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.UchiteriaSave = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CURRENT_STAGE_VERSION = 2;
  var LEGACY_STAGE_MAP = [0, 1, 2, 3, 4, 6, 9];

  function isFiniteNumber(v) { return typeof v === "number" && isFinite(v); }
  function isNonNegNumber(v) { return isFiniteNumber(v) && v >= 0; }

  function migrateStageIndex(stage, stageVersion, stageCount) {
    var st = isFiniteNumber(stage) ? Math.floor(stage) : 0;
    if (!stageVersion || stageVersion < CURRENT_STAGE_VERSION) {
      if (st >= 0 && st < LEGACY_STAGE_MAP.length) st = LEGACY_STAGE_MAP[st];
    }
    var maxSt = (stageCount || 10) - 1;
    if (st < 0) st = 0;
    if (st > maxSt) st = maxSt;
    return st;
  }

  /* data がうちてりあのセーブとして妥当か検証する。
     opts: { charIds:[], petIds:[], furnIds:[], stageCount:number, stageFloors:number[] }
     戻り値: { ok:true, migratedStage?:number } または { ok:false, error:"理由" } */
  function validateSaveData(data, opts) {
    opts = opts || {};
    var charIds = opts.charIds || null;
    var petIds = opts.petIds || null;
    var furnIds = opts.furnIds || null;
    var stageCount = opts.stageCount || 10;
    var stageFloors = opts.stageFloors || null;

    if (!data || typeof data !== "object" || Array.isArray(data))
      return { ok: false, error: "セーブデータの形式が違います" };
    if (!isFiniteNumber(data.seed))
      return { ok: false, error: "島の情報（seed）がありません" };
    if (!data.home || typeof data.home !== "object" ||
        !isFiniteNumber(data.home.x) || !isFiniteNumber(data.home.z) ||
        Math.abs(data.home.x) > 1000 || Math.abs(data.home.z) > 1000)
      return { ok: false, error: "おうちの場所の情報がありません" };
    if (data.home.ry !== undefined && !isFiniteNumber(data.home.ry))
      return { ok: false, error: "おうちの向きの情報が壊れています" };

    var sv = data.stageVersion;
    if (sv !== undefined && (!isFiniteNumber(sv) || sv < 1 || Math.floor(sv) !== sv))
      return { ok: false, error: "セーブのバージョン情報が壊れています" };

    var rawStageCount = (!sv || sv < CURRENT_STAGE_VERSION) ? LEGACY_STAGE_MAP.length : stageCount;
    if (data.stage !== undefined &&
        (!isFiniteNumber(data.stage) || data.stage < 0 || data.stage >= rawStageCount ||
         Math.floor(data.stage) !== data.stage))
      return { ok: false, error: "おうちの段階の情報が壊れています" };

    var effStage = migrateStageIndex(data.stage || 0, sv, stageCount);
    var maxFloor = stageFloors && stageFloors[effStage] ? stageFloors[effStage] - 1 : 2;

    if (!Array.isArray(data.residents) || data.residents.length === 0)
      return { ok: false, error: "家族の情報がありません" };
    if (data.residents.length > 50)
      return { ok: false, error: "家族の数が多すぎます" };
    for (var i = 0; i < data.residents.length; i++) {
      if (typeof data.residents[i] !== "string" ||
          (charIds && charIds.indexOf(data.residents[i]) < 0))
        return { ok: false, error: "知らない家族の情報が入っています" };
    }
    if (data.pets !== undefined) {
      if (!Array.isArray(data.pets) || data.pets.length > 50)
        return { ok: false, error: "ペットの情報が壊れています" };
      for (var j = 0; j < data.pets.length; j++) {
        if (typeof data.pets[j] !== "string" ||
            (petIds && petIds.indexOf(data.pets[j]) < 0))
          return { ok: false, error: "知らないペットの情報が入っています" };
      }
    }
    if (data.furniture !== undefined) {
      if (!Array.isArray(data.furniture) || data.furniture.length > 500)
        return { ok: false, error: "家具の情報が壊れています" };
      for (var k = 0; k < data.furniture.length; k++) {
        var f = data.furniture[k];
        if (!f || typeof f !== "object" || typeof f.type !== "string" ||
            (furnIds && furnIds.indexOf(f.type) < 0) ||
            !isFiniteNumber(f.x) || !isFiniteNumber(f.z))
          return { ok: false, error: "家具の情報が壊れています" };
        if (f.floor !== undefined &&
            (!isFiniteNumber(f.floor) || Math.floor(f.floor) !== f.floor ||
             f.floor < 0 || f.floor > maxFloor))
          return { ok: false, error: "家具の階の情報が壊れています" };
        if (f.rot !== undefined && !isFiniteNumber(f.rot))
          return { ok: false, error: "家具の向きの情報が壊れています" };
        if (f.id !== undefined && (!isFiniteNumber(f.id) || f.id < 0))
          return { ok: false, error: "家具の番号が壊れています" };
      }
    }
    var numFields = ["progress", "points", "timeMin", "nextFid"];
    for (var n = 0; n < numFields.length; n++) {
      var key = numFields[n];
      if (data[key] !== undefined && !isNonNegNumber(data[key]))
        return { ok: false, error: "数値の情報（" + key + "）が壊れています" };
    }
    if (data.timeMin !== undefined && data.timeMin >= 1440)
      return { ok: false, error: "時刻の情報が壊れています" };
    if (data.day !== undefined && (!isFiniteNumber(data.day) || data.day < 1))
      return { ok: false, error: "日数の情報が壊れています" };
    return { ok: true, migratedStage: effStage };
  }

  /* テキスト（書き出し文字列・ファイル内容）を検証付きで読み取る。
     戻り値: { ok:true, data } または { ok:false, error } */
  function parseSaveText(text, opts) {
    if (typeof text !== "string" || !text.trim())
      return { ok: false, error: "データが空です" };
    var data;
    try { data = JSON.parse(text.trim()); }
    catch (e) { return { ok: false, error: "JSONとして読めませんでした。書き出した文字列をそのまま貼り付けてください" }; }
    var v = validateSaveData(data, opts);
    if (!v.ok) return v;
    if (!data.stageVersion || data.stageVersion < CURRENT_STAGE_VERSION) {
      data.stage = v.migratedStage;
      data.stageVersion = CURRENT_STAGE_VERSION;
    }
    return { ok: true, data: data };
  }

  return {
    CURRENT_STAGE_VERSION: CURRENT_STAGE_VERSION,
    LEGACY_STAGE_MAP: LEGACY_STAGE_MAP,
    migrateStageIndex: migrateStageIndex,
    validateSaveData: validateSaveData,
    parseSaveText: parseSaveText
  };
});
