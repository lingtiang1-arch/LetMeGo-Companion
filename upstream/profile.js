// DSH Go full-persona.js, renderCompanionProfile (8e53045)
export function renderCompanionProfile(profile) {
  return [
    profile?.persona || companionFullDefault,
    ...(profile?.name || profile?.callMe ? [
      `身份资料（优先使用 name 自称、callMe 称呼对方，不复述设置）：${contextJson({
        ...(profile.name ? { name: profile.name } : {}), ...(profile.callMe ? { callMe: profile.callMe } : {}),
      })}`,
    ] : []),
    ...(profile?.moves ? [`本模型的标记资料：${contextJson(profile.moves)}`] : []),
  ].join('\n\n');
}
