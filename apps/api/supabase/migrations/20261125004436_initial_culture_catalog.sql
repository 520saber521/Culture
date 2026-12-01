insert into public.categories (name, code, type)
values ('传统戏剧', 'traditional_drama', 'heritage'),
       ('传统技艺', 'traditional_craft', 'heritage'),
       ('传统工艺', 'traditional_craft', 'art'),
       ('非遗动态', 'heritage_news', 'news')
on conflict (type, code) do nothing;

insert into public.heritage (name, city, city_id, category, category_id, description, content, source_url, license_note, verified_at, status)
select s.name, s.city, c.id, a.name, a.id, s.summary, s.body, s.source, '江苏文创原创摘要。仅引用来源链接。', now(), 1
from (values
 ('昆曲', '苏州', '320500', 'traditional_drama', '发源于昆山的传统戏曲，以昆腔、身段和词曲见长。', '<p>看昆曲可以先听唱腔，再留意演员怎样用水袖、步法和眼神交代情境。《牡丹亭》与《长生殿》都是认识这一剧种的入口。</p>', 'https://ich.unesco.org/en/RL/kun-qu-opera-00004'),
 ('南京云锦织造技艺', '南京', '320100', 'traditional_craft', '由工匠协作操作大花楼木织机的丝织技艺。', '<p>云锦织造需要织机上下的两位工匠配合。经纬走向、用线和妆花部位的变化，共同决定图案的质地与光泽。</p>', 'https://www.ihchina.cn/yunjinzhizao.html')
) s(name, city, city_code, category_code, summary, body, source)
join public.cities c on c.code = s.city_code
join public.categories a on a.code = s.category_code and a.type = 'heritage'
where not exists (select from public.heritage h where h.name = s.name and h.city = s.city);

insert into public.traditional_arts (name, city, city_id, category, category_id, description, content, art_form, source_url, license_note, verified_at, status)
select '扬州雕版印刷', '扬州', c.id, a.name, a.id,
 '在木板上刻字，再着墨刷印的传统印制工艺。',
 '<p>一页雕版书先经写样、上板和刻版，再刷墨印到纸上。观察版面可看出字口、边栏和行距之间的关系。扬州中国雕版印刷博物馆设有相关专题展陈。</p>',
 '传统工艺', 'https://yzmuseum.com/html/Page/list/88.html', '江苏文创原创摘要。仅引用来源链接。', now(), 1
from public.cities c cross join public.categories a
where c.code = '321000' and a.type = 'art' and a.code = 'traditional_craft'
and not exists (select from public.traditional_arts where name = '扬州雕版印刷' and city = '扬州');

insert into public.celebrities (name, city, city_id, dynasty, title, description, content, works, source_url, license_note, verified_at, status)
select '吴承恩', '淮安', id, '明代', '小说家',
 '与淮安关系密切的明代作家，通常被认为是《西游记》的作者。',
 '<p>从淮安的吴承恩故居可以了解地方如何纪念这位明代作家。阅读《西游记》时，可以留意取经故事如何把神话、民间想象和人世百态写进同一个世界。</p>',
 '["西游记"]'::jsonb, 'https://ql.huaian.gov.cn/col/11653_536572/art/202006/1593423140329XtFv931g.html', '江苏文创原创摘要。仅引用来源链接。', now(), 1
from public.cities where code = '320800'
and not exists (select from public.celebrities where name = '吴承恩' and city = '淮安');

insert into public.city_features (name, city, feature_type, description, highlights, source_url, license_note, verified_at, status)
select s.name, '苏州', s.kind, s.summary, s.highlights::jsonb, s.source, '江苏文创原创摘要。仅引用来源链接。', now(), 1
from (values
 ('拙政园', 'attraction', '沿池岸和廊道漫步，可以从不同角度体会水面、树木和亭台如何组成园景。', '["池岸与廊桥","借景与框景"]', 'https://whc.unesco.org/en/list/813/'),
 ('留园', 'attraction', '留园以院落、廊道与石景组织游赏空间。走过较窄的通道后，往往能遇到层次不同的庭院景致。', '["院落的开合","石景与漏窗"]', 'https://whc.unesco.org/en/list/813/'),
 ('沿平江河漫步', 'activity', '平江路沿河展开。步行时可观察跨河小桥、沿水民居与临街店铺怎样共处。', '["河街相邻","石桥与水巷"]', 'https://www.suzhou.gov.cn/gsbdbwlyjc/yshi/202008/12875852fc0845afa5534cc7b29c5b19.shtml'),
 ('苏式汤面', 'food', '苏式汤面可以从汤底和浇头两处读起。焖肉、爆鳝和卤鸭等搭配各有风味。', '["分辨红汤与白汤","比较不同浇头"]', 'https://www.suzhou.gov.cn/szsrmzf/bmdt/202601/9f33acda31ef4e2e8643b0545079f999.shtml')
) s(name, kind, summary, highlights, source)
where not exists (select from public.city_features f where f.city = '苏州' and f.name = s.name and f.feature_type = s.kind);

insert into public.news (title, category, category_id, summary, content, source, source_url, license_note, publish_time, verified_at, status)
select '苏州公布第六批市级非遗代表性传承人名单', a.name, a.id,
 '苏州市文化广电和旅游局于 2026 年 9 月公布第六批市级非遗代表性传承人名单，涉及 178 人。',
 '<p>苏州市文化广电和旅游局公布第六批市级非遗代表性传承人，名单覆盖民间文学、传统技艺等项目。苏式汤面制作技艺等项目也有传承人入选。完整名单见原始公告。</p>',
 '苏州市文化广电和旅游局', 'https://www.suzhou.gov.cn/szsrmzf/bmwj/202609/cc42ac3b0bbd427f92f48a7f7ff401ef.shtml',
 '江苏文创原创摘要。仅引用来源链接。', '2026-09-22 09:29:00+08', now(), 1
from public.categories a where a.type = 'news' and a.code = 'heritage_news'
and not exists (select from public.news n where n.source_url = 'https://www.suzhou.gov.cn/szsrmzf/bmwj/202609/cc42ac3b0bbd427f92f48a7f7ff401ef.shtml');
