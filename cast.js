// One identity per speaker across scenes, portraits and offline recording.
export const cast = {
  player: {
    name: '奇奇', english: 'Kiki', model: 'monkey', voice: 'af_sky', speed: 0.88,
    profile: '小猿瞭望员，善于观察，遇到危险会主动带队。',
  },
  finn: {
    name: '芬恩船长', english: 'Finn', model: 'otter', voice: 'am_michael', speed: 0.94,
    profile: '沉着的水獭船长，喜欢用问题引导奇奇自己找答案。',
  },
  dot: {
    name: '朵朵', english: 'Dot', model: 'dot', voice: 'af_bella', speed: 0.92,
    profile: '细心的兔姐姐，总能发现弟弟漏看的小细节。',
  },
  pip: {
    name: '皮普', english: 'Pip', model: 'pip', voice: 'am_puck', speed: 0.96,
    profile: '好奇的兔弟弟，爱抢答，猜错了也愿意再试。',
  },
  ember: {
    name: '安珀', english: 'Ember', model: 'fox', voice: 'af_heart', speed: 0.93,
    profile: '戴红围巾的小狐狸，负责点灯，总把伙伴的安全放在第一位。',
  },
  duck: {
    name: '露露', english: 'Rue', model: 'duck', voice: 'bf_alice', speed: 0.92,
    profile: '熟悉水路的鸭妈妈，耐心地为大家带路。',
  },
  luna: {
    name: '小缺口', english: 'Luna', model: 'luna', voice: 'af_nova', speed: 0.96,
    profile: '尾巴有月牙缺口的小银鱼，鼓起勇气游到鱼群最前面。',
  },
  narrator: { name: '旁白', voice: 'bf_emma', speed: 0.92 },
}

// Relative model scales for characters standing on the same floor.
export const castScale = { player: 0.87, finn: 0.857, dot: 0.565, pip: 0.52, ember: 0.658 }

export function speakerName(role) {
  const { name, english } = cast[role]
  return english ? name + ' · ' + english : name
}
