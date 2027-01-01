begin;

-- The existing private R2 object is now authorized for use in AnatomAR.
-- The regular resources_read policy still requires an active profile.
drop policy resources_exclude_local_textbook on public.resources;
update public.resources set status = 'published',
  license = 'Nhóm xác nhận quyền sử dụng trong AnatomAR',
  revision = revision + 1
where id = '0e26a8c9-51f0-4656-af33-2aea59d05032'
  and storage_provider = 'r2' and resource_type = 'pdf' and file_size = 61631537
  and status = 'archived';

create table public.textbook_sections (
  id text primary key,
  title text not null,
  system_ids text[] not null default '{}',
  organ_ids text[] not null default '{}',
  printed_from integer not null,
  printed_to integer not null,
  pdf_from integer not null,
  pdf_to integer not null,
  check (1 <= printed_from and printed_from <= printed_to and 1 <= pdf_from and pdf_from <= pdf_to and pdf_to <= 516)
);
alter table public.textbook_sections enable row level security;
revoke all on public.textbook_sections from public, anon, authenticated;
grant select on public.textbook_sections to authenticated;
create policy textbook_sections_read on public.textbook_sections for select to authenticated
  using (private.current_profile_id() is not null);

-- The printed and PDF page ranges follow the 2006 edition used in the demo.
insert into public.textbook_sections (id, title, system_ids, organ_ids, printed_from, printed_to, pdf_from, pdf_to)
values
  ('intro', 'Nhập môn giải phẫu học', '{}'::text[], '{}'::text[], 7, 11, 11, 15),
  ('1', 'Bài 1 · Đại cương về hệ xương và khớp', array['skeletal'], '{}'::text[], 12, 21, 16, 25),
  ('2', 'Bài 2 · Đại cương hệ cơ, cơ và mạc của đầu', array['muscular'], '{}'::text[], 22, 32, 26, 36),
  ('3', 'Bài 3 · Cơ và mạc của cổ và thân', array['muscular'], '{}'::text[], 33, 47, 37, 51),
  ('4a', 'Bài 4A · Thành ngực, thành bụng và ống bẹn', array['muscular'], '{}'::text[], 48, 57, 52, 61),
  ('4b', 'Bài 4B · Đáy chậu', array['muscular', 'reproductive'], '{}'::text[], 58, 64, 62, 68),
  ('5', 'Bài 5 · Cơ vùng nách và cánh tay', array['muscular'], '{}'::text[], 65, 72, 69, 76),
  ('6', 'Bài 6 · Cơ vùng cẳng tay và bàn tay', array['muscular'], '{}'::text[], 73, 80, 77, 84),
  ('7', 'Bài 7 · Cơ vùng mông và đùi', array['muscular'], '{}'::text[], 81, 87, 85, 91),
  ('8', 'Bài 8 · Cơ vùng cẳng chân và bàn chân', array['muscular'], '{}'::text[], 88, 96, 92, 100),
  ('9', 'Bài 9 · Động mạch dưới đòn và động mạch cảnh', array['circulatory'], '{}'::text[], 97, 103, 101, 107),
  ('10', 'Bài 10 · Tĩnh mạch và thần kinh đầu cổ', array['circulatory', 'nervous'], '{}'::text[], 104, 112, 108, 116),
  ('11', 'Bài 11 · Mạch máu của các chi', array['circulatory'], '{}'::text[], 113, 132, 117, 136),
  ('12', 'Bài 12 · Thần kinh của chi trên', array['nervous'], '{}'::text[], 133, 141, 137, 145),
  ('13', 'Bài 13 · Thần kinh của chi dưới', array['nervous'], '{}'::text[], 142, 151, 146, 155),
  ('14', 'Bài 14 · Mắt và thần kinh thị giác', array['nervous'], array['nerve.optic'], 152, 160, 156, 164),
  ('15', 'Bài 15 · Tai và thần kinh tiền đình ốc tai', array['nervous'], '{}'::text[], 161, 171, 165, 175),
  ('16', 'Bài 16 · Mũi, thần kinh khứu giác và hầu', array['respiratory', 'nervous'], '{}'::text[], 172, 177, 176, 181),
  ('17', 'Bài 17 · Thanh quản, khí quản và các tuyến liên quan', array['respiratory', 'endocrine'], array['organ.larynx', 'organ.trachea'], 178, 186, 182, 190),
  ('18', 'Bài 18 · Phế quản chính, cuống phổi và phổi', array['respiratory'], array['organ.lungs', 'organ.lung-left', 'organ.lung-right'], 187, 197, 191, 201),
  ('19', 'Bài 19 · Đại cương hệ tuần hoàn, các mạch chủ và tỳ', array['circulatory', 'lymphatic'], array['vessel.aorta', 'organ.spleen'], 198, 209, 202, 213),
  ('20', 'Bài 20 · Tim và hệ bạch huyết', array['circulatory', 'lymphatic'], array['organ.heart'], 210, 221, 214, 225),
  ('21', 'Bài 21 · Miệng và thực quản', array['digestive'], array['organ.esophagus'], 222, 230, 226, 234),
  ('22', 'Bài 22 · Trung thất, ổ bụng và phúc mạc', array['digestive'], '{}'::text[], 231, 243, 235, 247),
  ('23', 'Bài 23 · Dạ dày, ruột non và tụy', array['digestive'], array['organ.stomach', 'organ.small-intestine', 'organ.pancreas'], 244, 252, 248, 256),
  ('24', 'Bài 24 · Gan, đường mật ngoài gan và cuống gan', array['digestive'], array['organ.liver', 'organ.gallbladder'], 253, 261, 257, 265),
  ('25', 'Bài 25 · Ruột già', array['digestive'], array['organ.large-intestine'], 262, 268, 266, 272),
  ('26', 'Bài 26 · Mạch và thần kinh của các cơ quan tiêu hóa trong bụng', array['digestive', 'nervous'], '{}'::text[], 269, 280, 273, 284),
  ('27', 'Bài 27 · Thận và niệu quản', array['urinary'], array['organ.kidney', 'organ.kidney-left', 'organ.kidney-right', 'organ.ureter'], 281, 290, 285, 294),
  ('28', 'Bài 28 · Bàng quang, niệu đạo và hệ sinh dục nam', array['urinary', 'reproductive'], array['organ.bladder', 'organ.testis'], 291, 303, 295, 307),
  ('29', 'Bài 29 · Hệ sinh dục nữ', array['reproductive'], array['organ.uterus'], 304, 312, 308, 316),
  ('30', 'Bài 30 · Đại cương hệ thần kinh và các màng não tủy', array['nervous'], '{}'::text[], 313, 321, 317, 325),
  ('31', 'Bài 31 · Tủy sống', array['nervous'], array['structure.spinal-cord'], 322, 326, 326, 330),
  ('32', 'Bài 32 · Thân não và tiểu não', array['nervous'], array['structure.brainstem'], 327, 335, 331, 339),
  ('33', 'Bài 33 · Các thần kinh sọ', array['nervous'], '{}'::text[], 336, 349, 340, 353),
  ('34', 'Bài 34 · Gian não và các não thất', array['nervous'], array['structure.diencephalon'], 350, 354, 354, 358),
  ('35', 'Bài 35 · Đại não', array['nervous'], array['organ.brain'], 355, 361, 359, 365),
  ('36', 'Bài 36 · Hệ thần kinh tự chủ', array['nervous'], '{}'::text[], 362, 373, 366, 377),
  ('37', 'Bài 37 · Các đường dẫn truyền thần kinh', array['nervous'], '{}'::text[], 374, 382, 378, 386),
  ('38', 'Bài 38 · Hệ nội tiết', array['endocrine'], array['organ.thyroid', 'organ.parathyroid', 'organ.adrenal', 'organ.pineal'], 383, 387, 387, 391),
  ('39', 'Bài 39 · Các xương và khớp của đầu', array['skeletal'], array['bone.cranium'], 388, 400, 392, 404),
  ('40', 'Bài 40 · Các xương và khớp của thân', array['skeletal'], array['bone.vertebral-column', 'bone.rib'], 401, 412, 405, 416),
  ('41', 'Bài 41 · Các xương và khớp của chi trên', array['skeletal'], array['bone.humerus', 'bone.radius', 'bone.ulna'], 413, 425, 417, 429),
  ('42', 'Bài 42 · Các xương và khớp của chi dưới', array['skeletal'], array['bone.femur', 'bone.tibia', 'bone.fibula'], 426, 443, 430, 447),
  ('questions', 'Bộ câu hỏi trắc nghiệm trong sách', '{}'::text[], '{}'::text[], 444, 511, 448, 516);

create function public.cloud_save_textbook_note(p_section text, p_note text, p_flagged boolean)
returns public.study_notes language plpgsql security invoker set search_path = ''
as $$
declare
  actor text := private.current_profile_id();
  section public.textbook_sections%rowtype;
  saved public.study_notes;
begin
  if private.current_user_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được lưu ghi chú học tập.' using errcode = '42501';
  end if;
  select * into section from public.textbook_sections where id = p_section;
  if not found then raise exception 'Không tìm thấy bài trong giáo trình.' using errcode = 'PT404'; end if;
  if char_length(coalesce(p_note, '')) > 600 then
    raise exception 'Ghi chú tối đa 600 ký tự.' using errcode = 'PT422';
  end if;
  insert into public.study_notes (id, user_id, kind, target_id, system_id, system_ids, title, note, flagged)
  values ('note.' || gen_random_uuid(), actor, 'textbook', section.id,
    (select id from public.body_systems where id = section.system_ids[1]), section.system_ids,
    section.title, btrim(coalesce(p_note, '')), coalesce(p_flagged, false))
  on conflict (user_id, kind, target_id)
  do update set note = excluded.note, flagged = excluded.flagged
  returning * into saved;
  return saved;
end;
$$;
revoke all on function public.cloud_save_textbook_note(text,text,boolean) from public, anon, authenticated;
grant execute on function public.cloud_save_textbook_note(text,text,boolean) to authenticated;

commit;
