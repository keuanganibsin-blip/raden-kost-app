-- Seed the initial 18 RADEN KOST rooms. Existing room records are never overwritten.
insert into public.rooms
  (room_number, room_type, floor, status, rate_hourly, rate_daily, rate_weekly, rate_monthly, facilities, note)
values
  ('01','Standar',1,'available',35000,150000,850000,2500000,array['Kipas angin','Kasur single','Wi-Fi']::text[],null),
  ('02','Standar',1,'available',35000,150000,850000,2500000,array['Kipas angin','Kasur single','Wi-Fi']::text[],null),
  ('03','Standar',1,'available',35000,150000,850000,2500000,array['Kipas angin','Kasur single','Wi-Fi']::text[],null),
  ('04','Superior',1,'available',45000,200000,1100000,3200000,array['AC','Kasur queen','Wi-Fi','Kamar mandi dalam']::text[],null),
  ('05','Superior',1,'available',45000,200000,1100000,3200000,array['AC','Kasur queen','Wi-Fi','Kamar mandi dalam']::text[],null),
  ('06','Superior',1,'available',45000,200000,1100000,3200000,array['AC','Kasur queen','Wi-Fi','Kamar mandi dalam']::text[],null),
  ('07','Standar',2,'available',35000,150000,850000,2500000,array['Kipas angin','Kasur single','Wi-Fi']::text[],null),
  ('08','Standar',2,'available',35000,150000,850000,2500000,array['Kipas angin','Kasur single','Wi-Fi']::text[],null),
  ('09','Superior',2,'available',45000,200000,1100000,3200000,array['AC','Kasur queen','Wi-Fi','Kamar mandi dalam']::text[],null),
  ('10','Deluxe',2,'available',60000,275000,1500000,4200000,array['AC','Kasur queen','Smart TV','Wi-Fi','Air panas']::text[],null),
  ('11','Deluxe',2,'available',60000,275000,1500000,4200000,array['AC','Kasur queen','Smart TV','Wi-Fi','Air panas']::text[],null),
  ('12','Deluxe',2,'available',60000,275000,1500000,4200000,array['AC','Kasur queen','Smart TV','Wi-Fi','Air panas']::text[],null),
  ('13','Superior',3,'available',45000,200000,1100000,3200000,array['AC','Kasur queen','Wi-Fi','Kamar mandi dalam']::text[],null),
  ('14','Deluxe',3,'available',60000,275000,1500000,4200000,array['AC','Kasur queen','Smart TV','Wi-Fi','Air panas']::text[],null),
  ('15','Deluxe',3,'available',60000,275000,1500000,4200000,array['AC','Kasur queen','Smart TV','Wi-Fi','Air panas']::text[],null),
  ('16','VIP',3,'available',85000,400000,2200000,6000000,array['AC','Kasur king','Smart TV','Wi-Fi','Air panas','Kulkas mini','Balkon']::text[],null),
  ('17','VIP',3,'available',85000,400000,2200000,6000000,array['AC','Kasur king','Smart TV','Wi-Fi','Air panas','Kulkas mini','Balkon']::text[],null),
  ('18','VIP',3,'available',85000,400000,2200000,6000000,array['AC','Kasur king','Smart TV','Wi-Fi','Air panas','Kulkas mini','Balkon']::text[],null)
on conflict (room_number) do nothing;