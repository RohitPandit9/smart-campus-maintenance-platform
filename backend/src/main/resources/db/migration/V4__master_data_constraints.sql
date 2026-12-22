-- Master-data integrity rules enforced by AdminService are also enforced in the schema.
-- Department, category and building names are already UNIQUE from V1 (MySQL's default
-- collation makes those comparisons case-insensitive). Locations had no natural key.
ALTER TABLE locations
 ADD CONSTRAINT uq_locations_building_block_floor_room UNIQUE (building_id, block_name, floor, room);
