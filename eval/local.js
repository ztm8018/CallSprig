function runLocal(){
const base='2026-12-28',results=[];
function test(kind,str,expect,got){results.push([kind,str,expect,got,expect===got?'通过':'未通过'])}
for(const [input,exp] of [['明天15:00','2026-12-29 15:00'],['下周一14:30','2027-01-04 14:30'],['1月6日14:30','2027-01-06 14:30'],['后天上午十点半','2026-12-30 10:30'],['明天傍晚六点','2026-12-29 18:00'],['明天下午三点一刻','2026-12-29 15:15'],['明天下午三点四十五分','2026-12-29 15:45'],['明天下午','待确认']]){
const d=dateFor(input,base),t=clockOf(input);test('日期时间',input,exp,d&&t?d+' '+t:'待确认')}
for(const [q,when,shouldBlock] of [
 ['周末不要联系我','01-02T14:00',true],['周末不要联系我','01-04T14:00',false],
 ['晚上七点以后不要联系我','01-05T20:00',true],['晚上七点以后不要联系我','01-05T18:30',false],
 ['周末和晚上七点以后不要联系我','01-02T14:00',true],['周末和晚上七点以后不要联系我','01-04T20:00',true],
 ['上午九点到十一点不要联系我','01-04T10:00',true],['上午九点到上午十一点不要联系我','01-04T10:00',true],
 ['明天下午不要联系我','12-29T10:00',false],['明天下午不要联系我','12-29T15:00',true],
 ['1月5日到1月7日不要联系','01-06T10:00',true],['1月5日到1月7日不要联系','01-08T10:00',false],
 ['周六周日别联系我','01-03T10:00',true],['午休12:00到14:00别联系我','01-06T13:00',true],
 ['明天下午三点以后不要联系我','12-30T16:00',false],['明天下午三点以后不要联系我','12-29T16:00',true]]){
const ts=(when.startsWith('12')?'2026-':'2027-')+when;
test('禁联校验',q+' ／ '+ts.replace('T',' '),shouldBlock?'拦截':'放行',scheduleError([ts],q,base,true)?'拦截':'放行')}
for(const q of ['销售：我打电话？\n客户：只发微信。','[09:00] 销售：我打电话？\n[09:02] 客户：只发微信。','销售：我打电话？ 客户：只发微信。']){
test('客户原话',q.replaceAll('\n',' ↵ '),'只发微信。',split(q).filter(a=>a[0]==='客户').map(a=>a[1]).join('')||'未提取')}
for(const [stage,expect] of [[{plan:[{time:'明天15:00',channel:'微信',action:'确认报价'}],schedule:'明天10:00'},'明天15:00'],[{schedule:'明天15:00；后天16:00'},'明天15:00、后天16:00']])test('回访计划',stage.plan?'结构化新时间覆盖旧时间':'两次回访按原顺序读入',expect,readStages(stage).map(x=>x.time).join('、'))
for(const t of ['拟申请价|1780元|含安装，未批','次年软件费|680元/年|第二年起'])test('金额展示',t.replaceAll('|',' ／ '),t.split('|').join('、'),moneyRow(t).join('、'))
return results
}
