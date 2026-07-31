/**
 * ai.js — AI 调用模块
 * 支持 OpenAI 兼容接口（OpenAI / 智谱 / 月之暗面 / DeepSeek / 通义千问等）
 * 提供"记忆增强"能力：调用时自动注入历史积累的框架与偏好
 */

const AI = (() => {

  /** 获取当前 AI 配置 */
  function config() {
    return Store.getAIKeys() || {
      provider: 'openai',
      apiKey: '',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini'
    };
  }

  /** 是否已配置可用 */
  function isReady() {
    const c = config();
    return !!(c.apiKey && c.baseUrl && c.model);
  }

  /**
   * 通用对话接口
   * @param {Array} messages - [{role, content}]
   * @param {Object} opts - { temperature, maxTokens }
   */
  async function chat(messages, opts = {}) {
    const c = config();
    if (!c.apiKey) throw new Error('请先在设置中配置 AI API Key');

    const body = {
      model: c.model,
      messages,
      temperature: opts.temperature ?? 0.8,
      max_tokens: opts.maxTokens ?? 2000,
      stream: false
    };

    const resp = await fetch(`${c.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${c.apiKey}`
      },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const errText = await resp.text();
      let rawMsg = '';
      try { const j = JSON.parse(errText); rawMsg = j.error?.message || j.message || j.error || ''; } catch { rawMsg = errText.slice(0, 200); }
      // 把英文错误翻译成友好的中文提示
      const msg = translateError(rawMsg, resp.status, c);
      throw new Error(msg);
    }

    const json = await resp.json();
    return json.choices?.[0]?.message?.content || '';
  }

  /** 把 AI 服务商的英文错误翻译成中文友好提示 */
  function translateError(rawMsg, status, cfg) {
    const msg = (rawMsg || '').toLowerCase();
    const hint = `（原始信息：${rawMsg.slice(0, 100)}）`;

    // 认证类错误
    if (status === 401 || msg.includes('authentication') || msg.includes('invalid api key') || msg.includes('api key') && msg.includes('invalid')) {
      return `❌ API Key 无效或填写错误。\n\n请检查：\n1. Key 是否以 sk- 开头，是否完整复制（不要多空格）\n2. Key 是否和服务商匹配（DeepSeek 的 Key 只能配 DeepSeek 的地址）\n3. 去 DeepSeek 后台确认 Key 是否还在有效期\n\n${hint}`;
    }
    // 额度不足
    if (msg.includes('insufficient') || msg.includes('quota') || msg.includes('balance') || msg.includes('insufficient_balance') || msg.includes('no enough')) {
      return `❌ 账户额度不足。\n\n你的 AI 账户余额用完了，请去对应服务商后台充值或领取免费额度。\n\n${hint}`;
    }
    // 模型不存在
    if (msg.includes('model') && (msg.includes('not found') || msg.includes('does not exist') || msg.includes('invalid'))) {
      return `❌ 模型名称错误。\n\n当前填的模型是「${cfg.model}」，服务商不识别。\n请去设置里检查模型名是否拼写正确，或换一个模型名。\n\n${hint}`;
    }
    // 请求频率限制
    if (status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
      return `❌ 请求太频繁。\n\n请等几秒钟再试一次。\n\n${hint}`;
    }
    // 内容过长
    if (msg.includes('context length') || msg.includes('too long') || msg.includes('maximum')) {
      return `❌ 内容太长了。\n\n你粘贴的内容超出了 AI 的处理长度，请缩短后重试，或分段粘贴。\n\n${hint}`;
    }
    // 网络错误
    if (status === 0 || msg.includes('network') || msg.includes('failed to fetch') || msg.includes('cors')) {
      return `❌ 网络连接失败。\n\n可能是 API 地址不对，或者网络问题。\n当前 API 地址：${cfg.baseUrl}\n请检查地址是否正确，DeepSeek 应为 https://api.deepseek.com/v1\n\n${hint}`;
    }
    // 服务器错误
    if (status >= 500) {
      return `❌ AI 服务暂时不可用（${status}）。\n\n服务商服务器出问题了，请稍后再试。\n\n${hint}`;
    }
    // 其他
    return `❌ AI 调用失败（${status}）\n\n${hint}`;
  }

  /**
   * 单次提问（简化封装）
   */
  async function ask(prompt, systemPrompt, opts) {
    const messages = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    messages.push({ role: 'user', content: prompt });
    return chat(messages, opts);
  }

  /**
   * 加载所有写作框架（记忆库）
   */
  async function loadFrameworks() {
    return await Store.getAll(Store.STORES.frameworks);
  }

  /**
   * 加载 AI 记忆库（历史偏好、文案特征）
   */
  async function loadMemory() {
    return await Store.getAll(Store.STORES.aiMemory);
  }

  /**
   * 把记忆追加到 AI 记忆库
   */
  async function remember(memory) {
    return await Store.add(Store.STORES.aiMemory, memory);
  }

  /* ===== 场景 1：基于积累框架写文案 ===== */
  async function writeContent(topic, extraRequirements = '', selectedFrameworks = null, isRegen = false) {
    // 优先用用户勾选的框架；没勾选则 fallback 到全部框架（保持兼容）
    const frameworks = (selectedFrameworks && selectedFrameworks.length > 0)
      ? selectedFrameworks
      : await loadFrameworks();
    const memories = await loadMemory();
    const usedFrameworkTitles = frameworks.map(f => f.title);

    let frameworkText = '（暂无积累的框架，请自由发挥）';
    if (frameworks.length > 0) {
      frameworkText = frameworks.map((f, i) =>
        `【框架${i + 1}：${f.title}】\n${f.content}`
      ).join('\n\n');
    }

    let memoryText = '';
    if (memories.length > 0) {
      memoryText = '\n\n【历史偏好/风格记忆】\n' + memories.map(m => `- ${m.content}`).join('\n');
    }

    const systemPrompt = `你是一位资深的自媒体干货文案写手。
你会根据用户积累的写作框架和偏好记忆，为用户撰写高质量文案。
要求：
1. 严格使用用户提供的框架结构
2. 模仿用户历史喜好的风格与语气
3. 文案要有干货、有钩子、有共鸣
4. 输出完成后，另起一行用 "---" 分隔，简短总结这次写作用到了哪些框架/技巧（用于记忆）`;

    const userPrompt = `选题：${topic}

【用户积累的写作框架】
${frameworkText}
${memoryText}

${extraRequirements ? `额外要求：${extraRequirements}\n` : ''}请基于上述框架和偏好，为这个选题写一篇爆款文案。`;

    // 再生成时调高 temperature 产出差异化版本
    const result = await ask(userPrompt, systemPrompt, {
      temperature: isRegen ? 0.95 : 0.85,
      maxTokens: 2500
    });

    // 拆分正文与记忆摘要
    const parts = result.split('---');
    const content = parts[0].trim();
    const memorySummary = parts[1]?.trim();

    // 保存文案 + 记忆（记录用了哪些框架）
    const writing = await Store.add(Store.STORES.writings, {
      topic, content, requirements: extraRequirements,
      frameworkCount: frameworks.length,
      usedFrameworkTitles,
      isRegen
    });
    if (memorySummary) {
      await remember({ content: memorySummary, type: 'writing_style', ref: writing.id });
    }

    return { content, writing, memorySummary, usedFrameworkTitles };
  }

  /* ===== 场景 2：优化已有文案 ===== */
  async function optimizeContent(originalContent, direction = '') {
    const memories = await loadMemory();
    let memoryText = '';
    if (memories.length > 0) {
      memoryText = '\n【用户偏好记忆】\n' + memories.map(m => `- ${m.content}`).join('\n');
    }

    const systemPrompt = `你是文案优化大师。根据用户原始文案和偏好记忆，进行优化升级。
要求：保留核心信息，提升吸引力、节奏感、干货密度，让文案更"爆款"。`;

    const userPrompt = `【原始文案】
${originalContent}
${memoryText}
${direction ? `\n优化方向：${direction}` : ''}

请输出优化后的完整文案，并另起一行用"---"分隔，简短说明优化了哪些点。`;

    const result = await ask(userPrompt, systemPrompt, { temperature: 0.8, maxTokens: 2500 });
    const parts = result.split('---');
    return {
      content: parts[0].trim(),
      notes: parts[1]?.trim() || ''
    };
  }

  /* ===== 场景 3：分析爆款内容 ===== */
  async function analyzeHotContent(linkOrText, fetchedContent = '') {
    const frameworks = await loadFrameworks();
    let frameworkText = frameworks.length > 0
      ? '\n【用户已有框架库（用于对比借鉴）】\n' + frameworks.map(f => `- ${f.title}`).join('\n')
      : '';

    const systemPrompt = `你是爆款内容分析专家。请从以下维度分析：
1. 🔥 火爆原因：为什么能火？（情绪/痛点/钩子/反差/共鸣/实用性等）
2. 📝 文案提取：提炼核心文案结构与金句
3. 🧱 框架拆解：拆出可复用的写作框架
4. ✅ 我能用：哪些点可以借鉴，如何应用到我的账号`;

    // 如果是链接，尝试抓取内容
    let sourceText = fetchedContent;
    let linkHint = '';
    if (linkOrText.startsWith('http') && !fetchedContent) {
      // 尝试通过 CORS 代理抓取链接内容
      try {
        const proxyUrl = 'https://corsproxy.io/?url=' + encodeURIComponent(linkOrText);
        const resp = await fetch(proxyUrl, { signal: AbortSignal.timeout(10000) });
        if (resp.ok) {
          const html = await resp.text();
          // 提取纯文本（去 HTML 标签）
          sourceText = html
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 5000);  // 截断，避免太长
        }
      } catch (e) {
        console.warn('抓取链接失败:', e.message);
      }
      // 如果抓取失败或内容太短，用原始链接文本
      if (!sourceText || sourceText.length < 50) {
        sourceText = linkOrText;
        linkHint = '\n\n⚠️ 注意：无法自动抓取该链接的内容，以下分析基于你粘贴的链接地址。建议你手动复制文案内容后粘贴进来，分析效果会更好。';
      }
    } else {
      sourceText = fetchedContent || linkOrText;
    }

    const userPrompt = `${linkOrText.startsWith('http') ? `链接：${linkOrText}\n` : ''}内容如下：
${sourceText}
${frameworkText}${linkHint}

请详细分析。`;

    const result = await ask(userPrompt, systemPrompt, { temperature: 0.7, maxTokens: 3000 });

    // 自动把分析出的框架加入记忆库（用户后续可手动整理到框架库）
    await remember({
      content: `爆款分析：${linkOrText.slice(0, 50)}... → ${result.slice(0, 200)}`,
      type: 'analysis', ref: linkOrText
    });

    // 保存分析记录
    const record = await Store.add(Store.STORES.analysis, {
      source: linkOrText, content: result, analyzedAt: Store.now()
    });

    return { analysis: result, record };
  }

  /* ===== 场景 4：减肥建议 ===== */
  async function fitnessAdvice(profile, recentLogs) {
    const systemPrompt = `你是专业的健康减脂顾问。根据用户的身体数据和近期记录，给出：
1. 当前状况评估
2. 饮食建议（今日推荐吃什么、避坑）
3. 运动建议
4. 一句话鼓励`;

    const userPrompt = `【我的身体情况】
${JSON.stringify(profile, null, 2)}

【近期记录】
${JSON.stringify(recentLogs, null, 2)}

请给我制定/调整计划并给建议。`;

    return await ask(userPrompt, systemPrompt, { temperature: 0.7, maxTokens: 1500 });
  }

  return {
    config, isReady, chat, ask,
    writeContent, optimizeContent, analyzeHotContent, fitnessAdvice,
    loadFrameworks, loadMemory, remember
  };
})();
