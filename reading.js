/* 빠순사주 / BIAS ATLAS — 풀이
 * engine.js 의 확정된 계산에서 세 자리(처음 눈이 간 이유 / 계속 돌아보는 장면 / 거리감이 생기는 지점)의 문장을 고른다.
 * 문장은 모두 아래 표에 있고 번호가 고정돼 있다. 뜻이 바뀌면 새 번호를 쓴다(설문 응답이 섞이지 않게).
 * 서버도 이 파일을 읽어 번호·주제·주 규칙을 확인한다. 순수 함수만 둔다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.BiasReading = factory(root.BiasEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const VERSION = 'BA-READ-v2.0.0';
  /** 앞말의 받침에 맞는 조사만 돌려준다 */
  const J = (w, a, b) => E.josa(w, a, b).slice(w.length);
  const TOPICS = { entry: '처음 눈이 간 이유', retention: '계속 돌아보는 장면', distance: '거리감이 생기는 지점' };
  const RULE_K = { gongmang: '공망', amhap: '암합', hap: '합', hyeong: '형', chung: '충', pa: '파', hae: '해', other: '십성' };

  /* ───────── 문장표 ─────────
   * text: 스스로 확인할 수 있는 행동. head: 맨 위 문장의 조각. why: 근거를 팬의 경험에 빗댄 이유. scene: 상상으로 쓴 장면(설문에 쓰지 않음). */
  const S = {
    /* 처음 눈이 간 이유 — 드러난 글자(천간) */
    'EN-HAP-DAY': { rule: 'hap', head: '첫눈에', text: '처음 본 날 바로 다른 영상까지 찾아봤어.', why: '두 사람의 일간이 서로 짝이 되는 글자야. 드러난 자리에서 바로 맞물려서, 첫날의 속도에 빗댔어.' },
    'EN-HAP': { rule: 'hap', head: '무대로', text: '처음 눈에 들어온 건 얼굴보다 무대에서 맡은 파트였어.', why: '내 일간이 상대의 일간이 아닌 다른 천간과 짝이 돼. 본인보다 밖에서 맡은 역할 쪽이라, 무대 위 파트에 빗댔어.' },
    'EN-HAP-SIDE': { rule: 'hap', head: '우연히 본 클립으로', text: '일부러 찾은 게 아니라 추천에 뜬 클립으로 처음 봤어.', why: '상대의 일간과 짝이 되는 글자가 내 일간이 아니라 곁의 천간이야. 내가 찾아간 것보다 곁에서 걸린 쪽이라, 우연한 첫 만남에 빗댔어.' },
    'EN-CHUNG-DAY': { rule: 'chung', head: '낯가림부터', text: '처음엔 내 취향이 아니라고 생각했어.', why: '두 일간이 정면으로 부딪히는 글자야. 드러난 자리의 충을, 첫인상의 거부감에 빗댔어.' },
    'EN-CHUNG': { rule: 'chung', head: '반전으로', text: '첫인상과 다른 모습을 보고 나서 관심이 생겼어.', why: '내 일간과 상대의 다른 천간이 부딪혀. 본인이 아니라 겉에 걸친 글자와의 충이라, 첫인상이 뒤집힌 순간에 빗댔어.' },
    'EN-T-비견': { rule: 'other', head: '말투로', text: '처음 저장한 영상이 무대보다 말하거나 웃는 모습이었어.', why: '내 일간에서 보면 상대의 일간은 비견, 나와 같은 기운이야. 닮아서 편한 구석에 빗댔어.' },
    'EN-T-겁재': { rule: 'other', head: '승부욕으로', text: '이기려고 이를 악문 장면을 먼저 찾아봤어.', why: '내 일간에서 보면 상대의 일간은 겁재, 같은 기운인데 음양이 달라. 나와 겨루는 듯한 자극에 빗댔어.' },
    'EN-T-식신': { rule: 'other', head: '편한 얼굴로', text: '입덕 초반에 무대보다 먹방이나 브이로그를 먼저 챙겨 봤어.', why: '내 일간에서 보면 상대의 일간은 식신, 내가 편하게 풀어내는 기운이야. 힘을 뺀 모습에 빗댔어.' },
    'EN-T-상관': { rule: 'other', head: '애드리브로', text: '정해진 안무보다 애드리브나 돌발 표정이 나온 직캠부터 찾았어.', why: '내 일간에서 보면 상대의 일간은 상관, 틀을 벗어나 드러나는 기운이야. 정해지지 않은 순간에 빗댔어.' },
    'EN-T-편재': { rule: 'other', head: '큰 무대로', text: '처음 며칠은 큰 무대 영상만 연달아 봤어.', why: '내 일간에서 보면 상대의 일간은 편재, 넓게 움직이는 기운이야. 크게 쓰는 무대에 빗댔어.' },
    'EN-T-정재': { rule: 'other', head: '성실함으로', text: '연습량이나 자기 관리 얘기를 듣고 다시 보게 됐어.', why: '내 일간에서 보면 상대의 일간은 정재, 차곡차곡 쌓는 기운이야. 꾸준함에 빗댔어.' },
    'EN-T-편관': { rule: 'other', head: '눈빛으로', text: '처음 캡처한 장면이 웃는 얼굴보다 날 선 표정이었어.', why: '내 일간에서 보면 상대의 일간은 편관, 나를 긴장시키는 기운이야. 서늘한 표정에 빗댔어.' },
    'EN-T-정관': { rule: 'other', head: '태도로', text: '무대보다 인사하거나 인터뷰하는 태도를 보고 호감이 생겼어.', why: '내 일간에서 보면 상대의 일간은 정관, 반듯하게 잡아 주는 기운이야. 단정한 태도에 빗댔어.' },
    'EN-T-편인': { rule: 'other', head: '분위기로', text: '왜 끌렸는지 설명이 안 돼서 같은 영상을 여러 번 돌려봤어.', why: '내 일간에서 보면 상대의 일간은 편인, 한 번에 읽히지 않는 기운이야. 설명하기 어려운 분위기에 빗댔어.' },
    'EN-T-정인': { rule: 'other', head: '다정한 말로', text: '팬한테 건넨 말 한마디를 따로 저장해 둔 적이 있어.', why: '내 일간에서 보면 상대의 일간은 정인, 나를 채워 주는 기운이야. 위로가 된 말에 빗댔어.' },

    /* 계속 돌아보는 장면 — 지지와 지장간 */
    'RE-OVAM': { rule: 'gongmang', tags: ['amhap'], head: '설명 못 할 그 장면으로', text: '왜 보는지 설명은 못 하면서 반복해서 트는 영상이 하나 있어.', why: '내 공망 글자가 상대에게 있고, 바로 그 자리에 암합도 걸려. 비어 있는 자리를 숨은 짝이 붙드는 모양이라, 이유 없이 돌아가는 장면에 빗댔어.', scene: '자막도 없는 삼십 초짜리 영상. 끝나기 직전에 고개를 한 번 돌리는데, 너는 그걸 보려고 처음부터 다시 틀어.' },
    'RE-OV': { rule: 'gongmang', tags: ['hap'], head: '남들이 지나친 장면으로', text: '조회 수가 높지 않은데 나만 계속 돌려보는 영상이 있어.', why: '내 공망 글자가 상대에게 있고, 그 자리가 내 글자와 합을 이뤄. 비어 보이는 곳에 짝이 있는 모양이라, 남들이 지나친 장면에 빗댔어.', scene: '단체 영상 맨 끝줄. 카메라가 이미 다른 데로 갔는데 혼자 동작을 끝까지 마치는 사람. 너만 거기를 보고 있었지?' },
    'RE-AM-寅丑': { rule: 'amhap', head: '비하인드로', text: '입덕하고 나서는 무대보다 연습실 비하인드를 더 자주 돌려봐.', why: '寅(인) 속 甲(갑)과 丑(축) 속 己(기)가 짝이 돼. 겉에 드러나지 않은 글자끼리의 합이라, 무대 뒤의 연습에 빗댔어.', scene: '음악이 끊겼는데 혼자 그 동작을 한 번 더 해 보는 순간. 너, 여기서 자꾸 멈추지?' },
    'RE-AM-卯申': { rule: 'amhap', head: '대기실 영상으로', text: '본무대가 끝난 뒤의 대기실이나 퇴근길 영상을 꼭 챙겨 봐.', why: '卯(묘) 속 乙(을)과 申(신) 속 庚(경)이 짝이 돼. 겉에 드러나지 않은 글자끼리의 합이라, 무대가 끝난 뒤의 모습에 빗댔어.', scene: '조명이 꺼지고 마이크를 내려놓는 손. 숨을 고르다가 거울 속 자기한테 고개를 끄덕여.' },
    'RE-AM-午亥': { rule: 'amhap', head: '늦은 밤 라이브로', text: '편집된 영상보다 늦은 밤 라이브 다시보기를 더 오래 봐.', why: '午(오) 속 丁(정)과 亥(해) 속 壬(임)이 짝이 돼. 겉에 드러나지 않은 글자끼리의 합이라, 꾸미지 않은 밤의 대화에 빗댔어.', scene: '할 말이 떨어져서 창밖만 보는 칠 초. 아무도 말을 안 하는데 너는 거기서 나가지를 못해.' },
    'RE-YUK-DD': { rule: 'hap', head: '일상으로', text: '활동기보다 쉬는 기간에 올라온 일상 사진을 더 자주 열어 봐.', why: '두 사람의 일지가 육합이야. 가장 가까운 생활의 자리끼리 맞물려서, 꾸미지 않은 일상에 빗댔어.', scene: '편의점 앞, 모자를 눌러쓴 사진 한 장. 초점도 안 맞는데 너는 확대해서 봐.' },
    'RE-YUK-year': { rule: 'hap', head: '입덕 전 영상으로', text: '내가 좋아하기 전에 나온 영상까지 거슬러 올라가서 찾아봐.', why: '내 지지와 상대의 연지가 육합이야. 연주는 먼저 지나온 시간의 자리라, 예전 영상까지 찾아가는 마음에 빗댔어.', scene: '화질도 안 좋은 몇 년 전 영상. 지금은 안 하는 인사를 하는데, 너는 그 인사를 따라 해 봤지?' },
    'RE-YUK-month': { rule: 'hap', head: '늘 보던 영상으로', text: '새 영상이 없어도 자기 전에 늘 보는 영상이 정해져 있어.', why: '내 지지와 상대의 월지가 육합이야. 월주는 일하는 자리라, 몸에 밴 듯 다시 트는 무대에 빗댔어.', scene: '첫 소절이 나오기도 전에 다음 동작을 아는 영상. 너도 모르게 손끝이 먼저 움직여.' },
    'RE-YUK-day': { rule: 'hap', head: '흐린 셀카로', text: '공들인 화보보다 대충 찍은 셀카를 더 자주 열어 봐.', why: '내 지지와 상대의 일지가 육합이야. 일지는 가장 사적인 자리라, 꾸미지 않은 사진에 빗댔어.', scene: '반쯤 잘린 얼굴, 뒤에는 연습실 정수기. 너는 사진보다 그 뒤를 더 오래 봐.' },
    'RE-YUK-hour': { rule: 'hap', head: '끝난 뒤의 영상으로', text: '활동이 끝난 뒤에 올라온 짧은 영상을 더 자주 찾아봐.', why: '내 지지와 상대의 시지가 육합이야. 시주는 나중에 드러나는 자리라, 끝난 뒤에 남은 영상에 빗댔어.', scene: '짐을 다 싸고 불을 끄려다가, 바닥에 붙은 테이프를 한 번 밟고 나가.' },
    'RE-SAM': { rule: 'hap', head: '여럿이 있는 모습으로', text: '혼자 나온 영상보다 여럿이 같이 있는 모습을 더 자주 봐.', why: '두 사람의 글자를 합쳐야 삼합 세 글자가 채워져. 혼자서는 완성되지 않는 모양이라, 여럿이 어울리는 장면에 빗댔어.', scene: '다 같이 웃는데 그 사람만 반 박자 늦게 웃어. 너는 그 반 박자를 기다려.' },
    'RE-BANG': { rule: 'hap', head: '정주행으로', text: '마음에 들면 그 시기 영상을 처음부터 끝까지 정주행해.', why: '두 사람의 글자를 합쳐야 한 계절 세 글자가 채워져. 한 방향으로 모이는 모양이라, 한 시기를 통째로 보는 습관에 빗댔어.', scene: '새벽 세 시, 다음 화 자동 재생. 끄려던 손이 화면 위에서 멈춰.' },
    'RE-AMC': { rule: 'amhap', head: '작은 버릇으로', text: '말버릇이나 손버릇처럼 남들이 잘 모르는 걸 먼저 알아봐.', why: '드러난 일간과 상대 지지 속 글자가 짝이 될 수 있는 후보야. 숨은 글자를 드러난 쪽에서 알아보는 모양이라, 작은 버릇을 먼저 보는 눈에 빗댔어.', scene: '대답하기 전에 늘 소매 끝을 만져. 아무도 말한 적 없는데 너는 벌써 세 번째 봤지?' },
    'RE-T-비겁': { rule: 'other', head: '옛날 영상으로', text: '초창기 영상이랑 지금 영상을 번갈아 비교해 본 적이 있어.', why: '내 일간에서 보면 상대의 월지는 비겁, 나와 나란한 기운이야. 함께 지나온 시간에 빗댔어.', scene: '몇 년 전 영상 속 같은 자리, 같은 동작. 그때는 틀렸던 박자를 지금은 웃으면서 맞춰.' },
    'RE-T-식상': { rule: 'other', head: '장난치는 모습으로', text: '무대보다 장난치는 영상을 더 자주 돌려봐.', why: '내 일간에서 보면 상대의 월지는 식상, 내가 풀어내는 기운이야. 힘을 뺀 장난에 빗댔어.', scene: '진지하게 설명하다가 혼자 웃음이 터져. 옆에서 아무도 안 웃는데 너만 같이 웃어.' },
    'RE-T-재성': { rule: 'other', head: '완성된 무대로', text: '볼 게 없을 땐 결국 완성된 무대 영상으로 돌아가.', why: '내 일간에서 보면 상대의 월지는 재성, 손에 잡히는 결과의 기운이야. 완성된 무대에 빗댔어.', scene: '마지막 동작 뒤, 숨이 찬 채로 정면을 보는 일 초. 너는 늘 거기서 일시 정지를 눌러.' },
    'RE-T-관성': { rule: 'other', head: '버텨 낸 무대로', text: '힘든 티를 안 내고 끝까지 해낸 무대를 다시 찾아봐.', why: '내 일간에서 보면 상대의 월지는 관성, 버티고 책임지는 기운이야. 끝까지 해낸 무대에 빗댔어.', scene: '발목을 한 번 짚고 바로 다음 동작. 끝나고 나서야 아무도 몰랐다는 말을 해.' },
    'RE-T-인성': { rule: 'other', head: '인터뷰로', text: '인터뷰나 긴 글을 캡처해 두고 다시 읽어.', why: '내 일간에서 보면 상대의 월지는 인성, 나를 채워 주는 기운이야. 곱씹게 되는 말에 빗댔어.', scene: '질문을 듣고 한참 생각하다가, 처음 고른 단어를 바꿔 말해. 너는 바꾸기 전 단어를 기억하지?' },

    /* 거리감이 생기는 지점 — 충·형·해·파와 공망 */
    'DI-CHUNG-DD': { rule: 'chung', text: '하루 종일 보다가도 어느 날부터 며칠씩 안 볼 때가 있어.', why: '두 사람의 일지가 충이야. 가장 가까운 자리끼리 부딪혀서, 가까웠다 멀어지는 주기에 빗댔어.' },
    'DI-CHUNG-year': { rule: 'chung', text: '내가 좋아하기 전 시절 모습은 아직도 조금 낯설어서 잘 안 봐.', why: '내 지지와 상대의 연지가 충이야. 연주는 먼저 지나온 시간의 자리라, 내가 모르던 시절의 낯섦에 빗댔어.' },
    'DI-CHUNG-month': { rule: 'chung', text: '콘셉트가 크게 바뀌면 적응하는 데 시간이 걸려.', why: '내 지지와 상대의 월지가 충이야. 월주는 일하는 자리라, 활동하는 모습이 크게 바뀔 때의 어색함에 빗댔어.' },
    'DI-CHUNG-day': { rule: 'chung', text: '재미없는 장난이 나오면 그 부분은 넘기고 봐.', why: '내 지지와 상대의 일지가 충이야. 일지는 가장 사적인 자리라, 취향이 안 맞는 사소한 순간에 빗댔어.' },
    'DI-CHUNG-hour': { rule: 'chung', text: '갑자기 켜진 라이브는 알림을 보고도 넘길 때가 있어.', why: '내 지지와 상대의 시지가 충이야. 시주는 나중에 드러나는 자리라, 예고 없이 끼어드는 순간에 빗댔어.' },
    'DI-HYEONG': { rule: 'hyeong', text: '좋아하면서도 이것만은 고쳤으면 하는 점을 자꾸 떠올려.', why: '두 명식의 지지가 형이야. 맞춰 가느라 신경이 쓰이는 관계라, 자꾸 눈에 걸리는 한 가지에 빗댔어.' },
    'DI-HAE': { rule: 'hae', text: '사소한 말 한마디가 걸려서 그날은 더 안 본 적이 있어.', why: '두 명식의 지지가 해야. 크게 부딪히지는 않지만 어긋나는 관계라, 작은 서운함에 빗댔어.' },
    'DI-PA': { rule: 'pa', text: '몰아서 보다가 지쳐서 한동안 쉬었다 오는 편이야.', why: '두 명식의 지지가 파야. 이어지다 끊기는 관계라, 몰아 보고 쉬는 리듬에 빗댔어.' },
    'DI-GM-year': { rule: 'gongmang', text: '알려지기 전 시절 이야기는 일부러 찾아보지 않았어.', why: '내 공망 글자가 상대의 연지에 있어. 연주는 먼저 지나온 시간의 자리라, 손이 잘 안 가는 옛 시절에 빗댔어.' },
    'DI-GM-month': { rule: 'gongmang', text: '소속이나 활동 방식 얘기가 나오면 덕질이 잠깐 식어.', why: '내 공망 글자가 상대의 월지에 있어. 월주는 일하는 환경의 자리라, 활동 바깥 사정이 끼어드는 순간에 빗댔어.' },
    'DI-GM-day': { rule: 'gongmang', text: '좋아하는데도 사적인 얘기까지는 굳이 알고 싶지 않아.', why: '내 공망 글자가 상대의 일지에 있어. 일지는 가장 사적인 자리라, 거기서 한 걸음 멈추는 마음에 빗댔어.' },
    'DI-GM-hour': { rule: 'gongmang', text: '앞으로의 계획을 길게 말하는 영상은 잘 안 보게 돼.', why: '내 공망 글자가 상대의 시지에 있어. 시주는 나중에 드러나는 자리라, 먼 이야기에 손이 덜 가는 쪽에 빗댔어.' },
  };
  const topicOf = (id) => ({ EN: 'entry', RE: 'retention', DI: 'distance' }[id.slice(0, 2)]);
  /* CSV·DB 번호는 영문만 쓴다: R2-EN-01 … 표의 순서가 곧 번호라서 새 문장은 같은 주제의 끝에 더한다. */
  const CODE = {}, BY_CODE = {};
  (function () {
    const n = { EN: 0, RE: 0, DI: 0 };
    Object.keys(S).forEach((k) => {
      const p = k.slice(0, 2), code = 'R2-' + p + '-' + String(++n[p]).padStart(2, '0');
      CODE[k] = code;
      BY_CODE[code] = Object.assign({ key: k, code, topic: topicOf(k), tags: [] }, S[k]);
    });
  })();
  const statement = (code) => (Object.prototype.hasOwnProperty.call(BY_CODE, code) ? BY_CODE[code] : null);
  const pick = (key, basis) => Object.assign({}, BY_CODE[CODE[key]], { basis });

  /* ───────── 원국 먼저: 월령·통근·투간 ───────── */
  const PRODUCE = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  function natal(chart, who) {
    const day = E.stemInfo(E.STEMS[chart.pillars.day.s]);
    const known = E.POS.filter((p) => chart.pillars[p]);
    const helps = (el) => el === day.el || PRODUCE[el] === day.el;
    const out = { who, day, unknown: chart.unknown.slice(), roots: [], out: [], month: null };
    known.forEach((p) => {
      const b = E.branchInfo(E.BRANCHES[chart.pillars[p].b]);
      if (p === 'month') out.month = { char: b.char, main: b.main.char, el: b.main.el, helps: helps(b.main.el), ten: E.tenGod(day.char, b.main.char).k };
      b.hidden.forEach((h) => {
        if (h.el === day.el) out.roots.push({ pos: p, char: b.char, stem: h.char, role: h.role });
        known.forEach((q) => { if (E.STEMS[chart.pillars[q].s] === h.char && !(q === 'day')) out.out.push({ from: p, char: b.char, stem: h.char, at: q, role: h.role }); });
      });
    });
    const t = [];
    const hk = E.hk;
    t.push(out.month ? '월지 ' + hk(out.month.char) + '의 정기 ' + hk(out.month.main) + J(E.stemInfo(out.month.main).read, '은', '는') + ' 일간 ' + hk(day.char) + '에게 ' + out.month.ten + '. ' + (out.month.helps ? '월령이 일간을 돕는 쪽이야.' : '월령이 일간을 돕는 쪽은 아니야.') : '월주를 몰라 월령은 판단하지 않았어.');
    t.push(out.roots.length ? '일간은 ' + out.roots.map((r) => E.POS_B[r.pos] + ' ' + hk(r.char) + ' 속 ' + hk(r.stem)).join(', ') + '에 뿌리가 있어.' : (out.unknown.length ? '알려진 자리에서는 일간의 뿌리(통근)를 찾지 못했어.' : '일간의 뿌리(통근)가 없어.'));
    t.push(out.out.length ? '지장간이 천간에 드러난(투간) 글자는 ' + Array.from(new Set(out.out.map((o) => E.POS_S[o.at] + ' ' + hk(o.stem)))).join(', ') + '.' : '지장간에서 천간으로 드러난 글자는 ' + (out.unknown.length ? '알려진 자리에는 ' : '') + '없어.');
    out.lines = t;
    return out;
  }

  /* ───────── 암합 단계: 후보 / 기준 충족 / 보류 ───────── */
  const CORE = ['month', 'day'];
  function gradeAmhap(an, r) {
    if (r.kind !== '암합') return { grade: '후보', why: '드러난 천간과 지장간 사이의 조합이야. 자리 기준이 정해지지 않아 후보로만 둬.' };
    const block = [];
    r.members.forEach((m) => {
      an.cross.concat(m.who === 'A' ? an.natalA : an.natalP).forEach((x) => {
        if (x === r || x.status === '후보' || !x.members.some((n) => n.id === m.id)) return;
        if (x.kind === '지지충' || x.kind === '육합') block.push(x);
      });
    });
    if (block.length) return { grade: '보류', block, why: '같은 자리에 ' + Array.from(new Set(block.map((x) => (x.kind === '지지충' ? '충' : x.kind)))).join('·') + '이 함께 걸려 있어. 어느 쪽이 먼저인지 정하지 않고 보류했어.' };
    const core = r.members.every((m) => CORE.includes(m.pos));
    return core ? { grade: '기준 충족', why: '두 글자가 모두 월지나 일지에 있고, 같은 자리에 충이나 육합이 없어.' } : { grade: '후보', why: '글자는 맞지만 월지·일지끼리가 아니라서 후보로 둬.' };
  }

  /* ───────── 고르기 ───────── */
  const has = (r, who, pos, layer) => r.members.some((m) => m.who === who && m.pos === pos && m.layer === layer);
  const TEN_GROUP = { 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' };

  function entryOf(an) {
    const c = an.cross;
    const hap = c.filter((r) => r.kind === '천간합'), chung = c.filter((r) => r.kind === '천간충');
    const dd = (r) => has(r, 'A', 'day', 'S') && has(r, 'P', 'day', 'S');
    let r;
    if ((r = hap.find(dd))) return pick('EN-HAP-DAY', { rel: r });
    if ((r = chung.find(dd))) return pick('EN-CHUNG-DAY', { rel: r });
    if ((r = hap.find((x) => has(x, 'A', 'day', 'S')))) return pick('EN-HAP', { rel: r });
    if ((r = chung.find((x) => has(x, 'A', 'day', 'S')))) return pick('EN-CHUNG', { rel: r });
    if ((r = hap.find((x) => has(x, 'P', 'day', 'S')))) return pick('EN-HAP-SIDE', { rel: r });
    const a = E.STEMS[an.A.pillars.day.s], p = E.STEMS[an.P.pillars.day.s];
    const t = E.tenGod(a, p);
    return pick('EN-T-' + t.k, { ten: t, a: { who: 'A', pos: 'day', layer: 'S', char: a }, p: { who: 'P', pos: 'day', layer: 'S', char: p } });
  }

  function retentionOf(an) {
    const c = an.cross;
    const am = c.filter((r) => r.kind === '암합').map((r) => ({ r, g: gradeAmhap(an, r) }));
    const ov = an.overlaps.filter((o) => o.gm.gm.fromWho === 'A');
    const firm = am.find((x) => x.g.grade === '기준 충족');
    const ovAm = ov.map((o) => ({ o, x: am.find((x) => x.g.grade !== '보류' && o.rels.includes(x.r)) })).find((x) => x.x);
    if (ovAm) return pick('RE-OVAM', { rel: ovAm.x.r, grade: ovAm.x.g, gm: ovAm.o.gm });
    const HAP = ['육합', '삼합', '방합'];
    const ovHap = ov.map((o) => ({ o, r: o.rels.find((r) => HAP.includes(r.kind) && r.status !== '후보') })).find((x) => x.r);
    if (ovHap) return pick('RE-OV', { rel: ovHap.r, gm: ovHap.o.gm });
    const amKey = (r) => 'RE-AM-' + E.RULES.hiddenCombine.find((h) => r.members.every((m) => h.pair.includes(m.char))).pair.join('');
    if (firm) return pick(amKey(firm.r), { rel: firm.r, grade: firm.g });
    let r;
    if ((r = c.find((x) => x.kind === '육합' && has(x, 'A', 'day', 'B') && has(x, 'P', 'day', 'B')))) return pick('RE-YUK-DD', { rel: r });
    if ((r = c.find((x) => x.kind === '삼합' && x.status === '완성'))) return pick('RE-SAM', { rel: r });
    if ((r = c.find((x) => x.kind === '방합' && x.status === '완성'))) return pick('RE-BANG', { rel: r });
    const yuk = c.filter((x) => x.kind === '육합');
    if ((r = yuk.find((x) => has(x, 'A', 'day', 'B') || has(x, 'P', 'day', 'B')) || yuk[0])) return pick('RE-YUK-' + r.members.find((m) => m.who === 'P').pos, { rel: r });
    const cand = am.find((x) => x.g.grade === '후보');
    if (cand) return pick(amKey(cand.r), { rel: cand.r, grade: cand.g });
    const sh = c.filter((x) => x.kind === '천간-지장간' && has(x, 'A', 'day', 'S'));
    if ((r = sh.find((x) => x.members.some((m) => m.who === 'P' && CORE.includes(m.pos))) || sh[0])) return pick('RE-AMC', { rel: r, grade: gradeAmhap(an, r) });
    const pos = an.P.pillars.month ? 'month' : 'day';
    const b = E.branchInfo(E.BRANCHES[an.P.pillars[pos].b]);
    const a = E.STEMS[an.A.pillars.day.s];
    const t = E.tenGod(a, b.main.char);
    const item = pick('RE-T-' + TEN_GROUP[t.k], { ten: t, a: { who: 'A', pos: 'day', layer: 'S', char: a }, p: { who: 'P', pos, layer: 'B', char: b.char, hidden: b.main.char, hiddenRole: '정기' } });
    // 월주를 모르면 일지로 읽고, 설명에도 실제로 쓴 자리를 적는다
    if (pos === 'day') item.why = item.why.replace('상대의 월지', '상대의 일지');
    return item;
  }

  function distanceOf(an, used) {
    const c = an.cross;
    // 앞에서 '합'으로 읽은 바로 그 쌍은 뒤로 미룬다
    const key = (r) => r.members.map((m) => m.id).sort().join();
    const usedKey = used && used.basis.rel ? key(used.basis.rel) : '';
    const sort = (l) => l.slice().sort((x, y) => (key(x) === usedKey) - (key(y) === usedKey));
    const dd = (r) => has(r, 'A', 'day', 'B') && has(r, 'P', 'day', 'B');
    const ch = sort(c.filter((r) => r.kind === '지지충'));
    let r;
    if ((r = ch.find(dd))) return pick('DI-CHUNG-DD', { rel: r });
    if ((r = ch[0])) return pick('DI-CHUNG-' + r.members.find((m) => m.who === 'P').pos, { rel: r });
    if ((r = sort(c.filter((x) => x.family === '형' && x.status !== '후보'))[0])) return pick('DI-HYEONG', { rel: r });
    const usedGm = used && used.basis.gm;
    const gms = c.filter((x) => x.family === '공망' && x.gm.fromWho === 'A' && x !== usedGm);
    const order = ['day', 'month', 'year', 'hour'];
    if ((r = gms.sort((x, y) => order.indexOf(x.members[1].pos) - order.indexOf(y.members[1].pos))[0])) return pick('DI-GM-' + r.members[1].pos, { rel: r, gm: r });
    if ((r = sort(c.filter((x) => x.family === '해'))[0])) return pick('DI-HAE', { rel: r });
    if ((r = sort(c.filter((x) => x.family === '파'))[0])) return pick('DI-PA', { rel: r });
    return null;
  }

  /* ───────── 근거 다섯 단계 ───────── */
  const seat = (m) => (m.layer === 'P' ? E.POS_K : m.layer === 'S' ? E.POS_S : E.POS_B)[m.pos];
  function cell(an, m) {
    const dayA = E.STEMS[an.A.pillars.day.s];
    if (m.layer === 'P') return { who: m.who, seat: seat(m), char: m.char, read: E.stemInfo(m.char[0]).read + E.branchInfo(m.char[1]).read, layer: 'P', hidden: [] };
    const stem = m.hidden || (m.layer === 'S' ? m.char : E.branchInfo(m.char).main.char);
    const i = m.layer === 'S' ? E.stemInfo(m.char) : E.branchInfo(m.char);
    const isDay = m.who === 'A' && m.pos === 'day' && m.layer === 'S';
    return {
      who: m.who, seat: seat(m), char: m.char, read: i.read, el: i.el, yy: i.yy, layer: m.layer,
      hidden: m.layer === 'B' ? E.branchInfo(m.char).hidden.map((h) => ({ char: h.char, read: h.read, el: h.el, role: h.role, ten: E.tenGod(dayA, h.char).k, used: m.hidden ? h.char === m.hidden : h.role === '정기' })) : [],
      stem, stemRead: E.stemInfo(stem).read, stemEl: E.stemInfo(stem).el,
      ten: isDay ? '기준(일간)' : E.tenGod(dayA, stem).k,
    };
  }
  const relName = (r) => (r.kind === '천간-지장간' ? '암합(천간과 지장간)' : r.kind === '지지충' ? '충' : r.kind);

  function explain(an, item, nm) {
    nm = nm || { A: '나', P: '최애' };
    const hk = E.hk, b = item.basis, r = b.rel;
    const mems = r ? r.members : [b.a, b.p];
    const cells = mems.map((m) => cell(an, m));
    const where = (m) => nm[m.who] + '의 ' + seat(m) + ' ' + hk(m.char);
    const letters = [
      ['A', an.A], ['P', an.P],
    ].map(([w, ch]) => ({ who: w, cols: E.POS.map((p) => (ch.pillars[p] ? E.pillarName(ch.pillars[p]) : null)) }));

    /* 성립 조건 */
    const rule = [];
    if (!r) {
      rule.push('이 자리에서는 두 명식을 잇는 관계가 확인되지 않았어. 그래서 관계 대신 십성으로 읽었어.');
      rule.push('십성은 내 일간 ' + hk(b.a.char) + ' 기준이야. ' + where(b.p) + (b.p.hidden ? '의 정기 ' + hk(b.p.hidden) : '') + J(E.stemInfo(b.p.hidden || b.p.char).read, '은', '는') + ' ' + b.ten.k + '.');
    } else if (r.family === '공망') {
      rule.push.apply(rule, gmLines(b.gm, nm));
    } else {
      rule.push(r.members.map(where).join(', ') + '.');
      if (r.kind === '천간합') rule.push(r.members.map((m) => hk(m.char)).join('과 ').replace(/과 /, J(E.stemInfo(r.members[0].char).read, '과 ', '와 ')) + J(E.stemInfo(r.members[1].char).read, '은', '는') + ' 천간오합 다섯 쌍 가운데 하나야.');
      else if (r.kind === '천간충') rule.push('두 천간은 천간충 네 쌍 가운데 하나야.');
      else if (r.kind === '암합') rule.push(r.members.map((m) => hk(m.char) + ' 속 ' + hk(m.hidden)).join(', ') + '. 지장간끼리 천간오합이 돼.', '단계: ' + b.grade.grade + '. ' + b.grade.why);
      else if (r.kind === '천간-지장간') { const h = r.members.find((m) => m.hidden), s = r.members.find((m) => !m.hidden); rule.push('드러난 ' + hk(s.char) + J(E.stemInfo(s.char).read, '과', '와') + ' ' + hk(h.char) + ' 속 ' + hk(h.hidden) + '의 조합이야.', '단계: ' + b.grade.grade + '. ' + b.grade.why); }
      else if (r.kind === '삼합' || r.kind === '방합') rule.push(r.kind + '은 세 글자가 모두 있어야 해. 두 명식을 합쳐서 ' + r.group.map(hk).join('·') + '이 다 모였어.');
      else rule.push({ 육합: '두 지지는 육합 여섯 쌍 가운데 하나야.', 지지충: '두 지지는 지지충 여섯 쌍 가운데 하나야.', 파: '두 지지는 파 여섯 쌍 가운데 하나야.', 해: '두 지지는 해 여섯 쌍 가운데 하나야.', 상형: '子(자)와 卯(묘)는 두 글자만으로 상형이 돼.', 자형: '같은 글자 ' + hk(r.members[0].char) + J(E.branchInfo(r.members[0].char).read || '', '이', '가') + ' 양쪽에 있어서 자형이야.', 삼형: '삼형은 세 글자가 모두 있어야 해. 두 명식을 합쳐서 다 모였어.' }[r.kind]);
      if (r.family === '합') rule.push('합이 되는지까지만 봤어. 다른 오행으로 바뀌는지(합화)는 판단하지 않았어.');
      if (b.gm) rule.push.apply(rule, ['같은 자리에 공망도 따로 확인했어.'].concat(gmLines(b.gm, nm)));
    }

    /* 상반되는 근거: 같은 글자에 걸린 다른 관계, 뿌리, 미상 */
    const counter = [];
    const ids = r ? (r.family === '공망' ? [r.members[1].id] : r.members.map((m) => m.id)) : [];
    const soft = r && r.family === '합' || item.rule === 'amhap' || (item.topic === 'retention' && b.gm);
    const seen = new Set();
    an.cross.concat(an.natalA, an.natalP).forEach((x) => {
      if (!r || x === r || x === b.gm || x.status === '후보' || !x.members.some((m) => ids.includes(m.id))) return;
      const against = soft ? ['충', '형', '파', '해', '공망'].includes(x.family) : x.family === '합' || x.kind === '암합';
      if (!against) return;
      if (x.family === '공망' && !ids.includes(x.members[1].id)) return;
      const t = x.family === '공망' ? where(x.members[1]) + J(E.branchInfo(x.members[1].char).read, '은', '는') + ' ' + nm[x.gm.fromWho] + '의 일주 기준 공망이기도 해.' : x.members.map(where).join(', ') + ' 사이에 ' + relName(x) + J(relName(x).replace(/\(.*/, ''), '이', '가') + ' 있어.';
      if (!seen.has(t)) { seen.add(t); counter.push(t); }
    });
    if (counter.length > 4) { const more = counter.length - 3; counter.length = 3; counter.push('이 밖에도 ' + more + '개가 더 있어. 평면도에서 모두 볼 수 있어.'); }
    if (counter.length) counter.push(soft ? '그래서 맞물리는 힘이 온전하다고 보지는 않아.' : '그래서 멀어지는 쪽으로만 읽지는 않아.');
    const unk = [['A', an.A], ['P', an.P]].filter((x) => x[1].unknown.length).map((x) => nm[x[0]] + '의 ' + x[1].unknown.map((p) => E.POS_K[p]).join('·'));
    if (unk.length) counter.push(unk.join(', ') + J(unk[unk.length - 1], '을', '를') + ' 몰라서, 그 자리의 관계는 없다고 말할 수 없어.');
    if (!counter.length) counter.push('같은 글자에 걸린 반대 근거는 찾지 못했어.');
    return { cells, letters, rule, counter, fan: item.why, linked: !!r };
  }

  /** 공망 검산: 일주 → 순 → 공망 두 지지 → 실제 자리 → 그 글자의 지장간 */
  function gmLines(rel, nm) {
    const g = rel.gm, t = rel.members[1], hk = E.hk;
    return [
      nm[g.fromWho] + '의 일주 ' + E.hkPair(g.basisName) + J(E.branchInfo(g.basisName[1]).read, '은', '는') + ' ' + E.hkPair(g.sun.slice(0, 2)) + '순에 들어.',
      '이 순에서 비는 지지는 ' + g.empty.map(hk).join(', ') + '.',
      nm[t.who] + '의 ' + E.POS_B[t.pos] + '가 ' + hk(t.char) + J(E.branchInfo(t.char).read, '이라서', '라서') + ' 여기에 걸려. ' + (g.fromWho === t.who ? '내 원국 안의 공망이야.' : '내 원국의 공망과는 따로 세는 자리야.'),
      hk(t.char) + '의 오행 ' + E.branchInfo(t.char).el + J(E.EL_K[E.branchInfo(t.char).el], '이', '가') + ' 통째로 없어지는 건 아니야. 속에 ' + E.branchInfo(t.char).hidden.map((h) => hk(h.char)).join(', ') + J(E.branchInfo(t.char).hidden.slice(-1)[0].read, '이', '가') + ' 그대로 있어.',
    ];
  }

  /* ───────── 한 쌍 읽기 ───────── */
  function readPair(an) {
    const entry = entryOf(an), retention = retentionOf(an), distance = distanceOf(an, retention);
    return { entry, retention, distance, headline: '입덕은 ' + entry.head + ', 정착은 ' + retention.head + '.', natal: { A: natal(an.A, 'A'), P: natal(an.P, 'P') } };
  }
  const linked = (it) => !!(it && it.basis.rel);

  /** 최애와 차애의 차이. 순위나 점수를 만들지 않고, 어느 자리에 연결이 있는지만 말한다. */
  function contrast(rb, rc) {
    const t = Object.keys(TOPICS);
    const on = (r) => t.filter((k) => linked(r[k]));
    const b = on(rb), c = on(rc);
    const onlyB = b.filter((k) => !c.includes(k)), onlyC = c.filter((k) => !b.includes(k)), both = b.filter((k) => c.includes(k));
    const q = (l) => l.map((k) => '‘' + TOPICS[k] + '’').join(', ');
    const out = [];
    if (onlyB.length) out.push(q(onlyB) + '에서는 최애하고만 연결이 있어.');
    if (onlyC.length) out.push(q(onlyC) + '에서는 차애하고만 연결이 있어.');
    if (both.length) {
      const diff = both.filter((k) => rb[k].rule !== rc[k].rule);
      const same = both.filter((k) => rb[k].rule === rc[k].rule);
      diff.forEach((k) => out.push('‘' + TOPICS[k] + '’에서 최애와는 ' + RULE_K[rb[k].rule] + ', 차애와는 ' + RULE_K[rc[k].rule] + J(RULE_K[rc[k].rule], '이야', '야') + '.'));
      if (same.length) out.push(q(same) + '에서는 둘 다 같은 종류의 연결이야.');
    }
    if (!out.length) out.push('두 사람 모두 확인되는 연결이 없어.');
    return out;
  }

  /** 설문 2번 문장: 최애 풀이의 행동 문장 가운데 하나를 똑같은 확률로 뽑는다. 뽑은 뒤에는 바꾸지 않는다. */
  function drawStatement(reading, rand) {
    const list = ['entry', 'retention', 'distance'].map((k) => reading[k]).filter(Boolean);
    return list.length ? list[Math.min(list.length - 1, Math.floor(rand() * list.length))] : null;
  }

  return { VERSION, TOPICS, RULE_K, STATEMENTS: BY_CODE, CODE, statement, natal, gradeAmhap, readPair, explain, contrast, drawStatement, linked, seat, relName };
});
