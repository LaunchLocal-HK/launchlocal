import { createZxkolSearch } from './lib/zxkol.mjs';
try {
  const search = createZxkolSearch(process.env);
  const args = process.argv.slice(2);
  if (args.length === 0) console.log('本地配置格式通过。未联网，密钥有效性和余额未验证。');
  else if (args.length === 1 && args[0] === '--live') {
    const { billing } = await search('木梳');
    const number = n => Number.isFinite(n) ? n : '未提供';
    console.log('小红书搜索返回成功。', {
      callsCharged: number(billing?.callsCharged),
      walletChargedCny: number(billing?.walletChargedCny)
    });
  } else throw Error('仅支持无参数检查或 --live 单次查询。');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
