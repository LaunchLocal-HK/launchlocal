import type { Playbook } from '../campaign/types.js';

// Configuration from docs/playbooks/douyin-market-playbook.md (section 3).
// Scope and mapping: docs/playbooks/README.md. Keep the JSON and this object in sync.
// Draft rules are active; draft does not mean disabled or production-validated.
const playbook: Playbook = {
  "id": "douyin",
  "displayName": "抖音",
  "version": "0.2.0-source-draft",
  "status": "draft",
  "defaultMarket": "CN",
  "defaultLocale": "zh-CN",
  "toneGuidelines": [
    "开头描述有证据的可见展示或使用过程，再交代商品事实、价格和购买条件；可见展示不等于经验证的功效。",
    "以下风格是LaunchLocal内部写作选择，尚无pilot效果证明；不声称是平台算法偏好或官方效果保证。",
    "标题和正文具体、清楚，优先描述商家已确认的事实与使用场景，不用夸张承诺或虚构紧迫感。",
    "不能虚构亲测、购买经历、客户评价、销量、互动量或排名；真实体验也需有输入依据及使用授权。",
    "价格、币种、配置、库存、配送和售后条件按商家资料表达；未知内容不补造，不把分析假设写成事实。",
    "客服回复直答已有依据的问题，保留限制和适用条件；没有依据的回复按当前接口留空并填写missingInformation，不伪造政策。",
    "发布前由商家核实商业披露、事实和履约能力；模型不能批准发布，也不能宣称法律合规已获保证。"
  ],
  "contentPatterns": [
    "营销文字/口播顺序建议：有依据的使用展示 → 商品事实与限制 → 价格/优惠条件 → 合规CTA。不得为吸引注意虚构效果或剧情冲突。",
    "占位结构，仅示意信息顺序，不是事实或已批准范例：{use_scene}：{product_name}，{key_fact}，{primary_variant_price}。",
    "占位结构：{customer_pain_point}时可看{visible_feature}；{natural_variation_or_limit}。仅在输入有依据时表达场景和限制。",
    "占位结构：{variant_a}自用；{variant_b}送礼，{shipping_condition}。用途应表述为建议，价格和配送须有已确认资料。",
    "当前文案输出是单个text；标题、正文/口播、CTA可按内容需要组织在text内，不要求新增字段、不机械填满。客服模板不套用营销标题和CTA结构。",
    "仅替换有商家依据的占位信息；未知字段不输出花括号占位符，不自动补政策，记录到missingInformation。"
  ],
  "culturalNotes": [
    "服务对象为香港小微商家；此配置默认面向中国内地，defaultMarket=CN、defaultLocale=zh-CN，不把平台当作地区。",
    "文化寓意仅作描述，不承诺招财、转运、健康或治疗效果；工艺、产地、身份、手工和资质说法需要可核实依据与授权。",
    "原文要求事实附来源、日期和可信度；当前Fact只有id/text，不能把ID存在等同于事实已验证。缺少证据元数据需由集成层补充。",
    "趋势、销量和市场信号与商品事实分开；无社媒资料时不声称跟踪热点，不宣称已接平台API或已爬取数据。",
    "这份配置不包含商品价格、库存、物流政策或FAQ答案；不得把示例或外部研究摘要移植为当前商品事实。",
    "当前无经商家批准的真实范例，approvedExamples为空；contentPatterns只保存原文占位结构及其代码适配说明。",
    "内部词表是保守风险线索，不是官方完整违禁词表；字面命中只提示复核，语义审核结合用途、证据和上下文判定。",
    "来源文档引用的法规、平台规则及查阅日期保存在本文附录，未在本次转换中重新联网核验。店铺命名、特定类目规则或征求意见稿不得扩大适用范围。",
    "销售主体、平台准入、税务、海关和境内/跨境销售路线未明确时保持待验证；税率、交易限额等不作为所有商品的默认承诺。",
    "追踪链接、QR、优惠码和DM关键词须由业务模块提供；当前代码仅生成UTM和事件建议，不会生成优惠资格或真实营销效果。",
    "抖音原文中的公益/宗教营销通知属于2026-12-07征求意见稿；不得当作现行已生效规则自动阻挡所有相关表述。全球购准入及生效版本也需核实。"
  ],
  "approvedExamples": [],
  "avoidExamples": [
    "全网第一，100%有效，买了一定好运。",
    "最低价清仓，随时结束，再不抢就没了。",
    "平台官方推荐，保证永不损坏。"
  ],
  "checklist": [
    {
      "id": "text_present",
      "kind": "non_empty",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "对外文字不能为空；为空只报告，不补造。"
    },
    {
      "id": "length",
      "kind": "max_codepoints",
      "enabled": true,
      "configured": false,
      "severity": "warning",
      "instruction": "未提供经核实的平台限额或团队批准的字数预算，暂不填写max；正式配置时注明适用内容类型。"
    },
    {
      "id": "restricted_wording",
      "kind": "forbidden_terms",
      "enabled": true,
      "configured": true,
      "severity": "warning",
      "instruction": "来源为指南内部保守词表，补充简繁体字面变体；命中只提示人工复核，不证明违法，未命中也不证明安全。包含“最”等宽泛词，需结合语境。",
      "terms": [
        "最",
        "第一",
        "唯一",
        "顶级",
        "頂級",
        "国家级",
        "國家級",
        "100%",
        "永久",
        "绝对",
        "絕對",
        "保证有效",
        "保證有效",
        "招财",
        "招財",
        "旺运",
        "旺運",
        "包治",
        "根治",
        "全网最低",
        "全網最低",
        "仅此一次",
        "僅此一次",
        "随时涨价",
        "隨時漲價"
      ]
    },
    {
      "id": "native_tone",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "warning",
      "instruction": "营销文案采用以下内部风格：开头描述有证据的可见展示或使用过程，再交代商品事实、价格和购买条件；可见展示不等于经验证的功效。 客服回答只要求清楚直答，不强制套营销叙事结构。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "fact_consistency",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "核对商品名称、材料、价格、币种、款式、包含物品、库存、运费、时效、养护与售后是否有商家输入支持；不得从brief、范例或社媒分析推导新商品事实。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "claims_evidence",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "检查工艺、原产地、品牌/身份、纯手工、真伪、资质、专利、认证、授权和效果等说法是否有足够依据；未验证的说法不能直接作为卖点。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "absolute_and_health_claims",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "按内部写作边界检查夸大或误导的绝对化优越性、永久保证、治疗/医疗效果、招财转运和适合所有人等承诺；不要把最近、第一步等普通用法机械判为绝对化宣传，不以变体规避审查。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "price_promotion",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "检查价格与交易条件是否完整一致，优惠能否兑现，活动是否有真实日期和条件；禁止无依据最低价、虚假折扣、原价比较、虚构库存紧张或限时限量。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "advertising_disclosure",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "对于营销文案检查商业推广的可识别性与披露；原文指出体验分享/测评附购物链接等购买方式时需显著标明广告。最终发布载体、商业关系或披露工具未知时标待核实；不机械要求每条客服回答附广告标识。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "citation_and_metrics",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "检查统计、销量、评价、点击、询问、转化、退货率、排名和市场趋势是否有来源、日期、样本定义及适用范围；无真实pilot或后台数据时不得编造效果。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "faq_boundaries",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "客服及FAQ内容只采用已确认的价格、库存、配送、真伪/资质、养护和售后信息；不新增免运费、无条件退款或永久完好等承诺，不减损适用法定权利。具体法定权利及例外未确认时不得自行做法律结论。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "unresolved_placeholders",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "检查待对外使用的文案或回复是否残留{product_name}等结构占位符，或把未知/待验证的资料包装成确定承诺；缺项应记录到missingInformation，不强行填满。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "douyin_misleading_marketing",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "error",
      "instruction": "按原文创作者规则示例检查虚构商品来源、未证实资质/专利/授权、不当背书、虚假关注提示、贬低第三方和团队/家庭矛盾或卖惨剧情营销；检查引导私下交易或绕过平台管控的内容。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    },
    {
      "id": "douyin_charity_draft_review",
      "kind": "semantic",
      "enabled": true,
      "configured": true,
      "severity": "warning",
      "instruction": "公益、慈善、募捐、宗教或购买即捐赠等说法应核实活动、授权和适用规则；来源通知是征求意见稿，仅作风险复核线索，不能凭该稿认定现行平台违规。 仅依据当前输入和被审核文字判定；不得根据平台名称补规则。缺上下文、适用范围或逐字证据时标not_assessed，说明所缺资料，不猜测通过。"
    }
  ]
};

export default playbook;
