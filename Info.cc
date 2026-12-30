//////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

#include "Info.hh"

bool Info::ok() const {

  int npl = num_players();

  if (int(grid.size()) != board_rows()) {
    cerr << "error: mismatch in number of rows" << endl;
    return false;
  }

  if (int(grid[0].size()) != board_cols()) {
    cerr << "error: mismatch in number of columns" << endl;
    return false;
  }

  if (not (rnd >= 0 and rnd <= num_rounds())) {
    cerr << "error: wrong number of rounds" << endl;
    return false;
  }

  if (int(scr.size()) != npl or int(w_killed.size()) != npl or
      int(nb_cells.size()) != npl or int(stats.size()) != npl or
      int(player2warriors.size()) != npl) {
    cerr << "error: wrong size of per-player vectors" << endl;
    return false;
  }

  for (int pl = 0; pl < npl; ++pl) {
    double st = stats[pl];
    if (st != -1 and not (0 <= st and st <= 1)) {
      cerr << "error: status should be -1 or within [0, 1]" << endl;
      return false;
    }
  }

  int expected_units = npl + npl*num_ini_warriors_per_player() + npl*NUM_ENEMY_TYPES + 1;
  if (int(units.size()) != expected_units) {
    cerr << "error: units has a wrong number of units" << endl;
    return false;
  }

  // Check units
  int num_alive = 0;
  for (int id = 0; id < expected_units; ++id) {
    const Unit& u = units[id];

    if (u.id != id) {
      cerr << "error: unit " << id << " has wrong identifier" << endl;
      return false;
    }

    if (int(u.weapons.size()) != NUM_WEAPON_TYPES or int(u.enemies_killed.size()) != NUM_ENEMY_TYPES) {
      cerr << "error: unit " << id << " has wrong size of weapons or enemies_killed" << endl;
      return false;
    }

    UnitType expected_type;
    int expected_player;
    if (id < npl) {
      expected_type = Beatrix;
      expected_player = id;
    }
    else if (id < first_enemy_id()) {
      expected_type = Warrior;
      expected_player = u.player;
    }
    else if (id < bill()) {
      expected_type = UnitType(ORen + (id - first_enemy_id()) % NUM_ENEMY_TYPES);
      expected_player = (id - first_enemy_id()) / NUM_ENEMY_TYPES;
    }
    else {
      expected_type = Bill;
      expected_player = -1;
    }

    if (u.type != expected_type or u.player != expected_player) {
      cerr << "error: unit " << id << " has wrong type or player" << endl;
      return false;
    }

    if (u.type != Bill and not player_ok(u.player)) {
      cerr << "error: unit " << id << " has wrong player" << endl;
      return false;
    }

    if (u.alive) {
      ++num_alive;
      if (not pos_ok(u.pos) or grid[u.pos.i][u.pos.j].id != id) {
        cerr << "error: alive unit " << id << " is not in its position in the grid" << endl;
        return false;
      }
    }
    else if (u.pos != Pos(-1, -1)) {
      cerr << "error: dead unit " << id << " should have position (-1, -1)" << endl;
      return false;
    }

    if (u.type == Beatrix) {
      if (u.alive and (u.life <= 0 or u.life > max_life() or u.rounds_to_revive != 0)) {
        cerr << "error: alive Beatrix " << id << " has wrong life or rounds_to_revive" << endl;
        return false;
      }
      if (not u.alive and (u.rounds_to_revive <= 0 or u.rounds_to_revive > rounds_to_revive())) {
        cerr << "error: dead Beatrix " << id << " has wrong rounds_to_revive" << endl;
        return false;
      }
      for (int k = 0; k < NUM_ENEMY_TYPES; ++k) {
        bool enemy_dead = not units[first_enemy_id() + NUM_ENEMY_TYPES*id + k].alive;
        if (u.enemies_killed[k] != enemy_dead) {
          cerr << "error: enemies_killed of Beatrix " << id << " does not match the enemies" << endl;
          return false;
        }
        if (u.enemies_killed[k] and not u.weapons[k]) {
          cerr << "error: Beatrix " << id << " killed an enemy without the weapon" << endl;
          return false;
        }
      }
    }
    else if (u.type == Warrior) {
      if (not u.alive) {
        cerr << "error: warrior " << id << " is dead at the end of the round" << endl;
        return false;
      }
      if (player2warriors[u.player].count(id) == 0) {
        cerr << "error: warrior " << id << " is not in player2warriors" << endl;
        return false;
      }
    }
    else if (u.type == Bill) {
      if (u.alive != (bill_killer == -1)) {
        cerr << "error: Bill alive does not match bill_killer" << endl;
        return false;
      }
    }
  }

  if (bill_killer != -1 and not player_ok(bill_killer)) {
    cerr << "error: wrong bill_killer" << endl;
    return false;
  }

  // Warriors never change their player.
  for (auto& s : player2warriors)
    if (int(s.size()) != num_ini_warriors_per_player()) {
      cerr << "error: wrong number of warriors of a player" << endl;
      return false;
    }

  // Check grid
  vector<int> tmp_nb_cells(npl, 0);
  int ids_in_cells = 0;
  int num_medicines_in_grid = 0;
  vector<vector<int>> weapon_count(npl, vector<int>(NUM_WEAPON_TYPES, 0));

  for (int i = 0; i < board_rows(); ++i) {
    for (int j = 0; j < board_cols(); ++j) {
      const Cell& c = grid[i][j];

      if (c.type == Wall) {
        if (c.owner != -1 or c.id != -1 or c.medicine or c.weapon != -1) {
          cerr << "error: wall cell " << Pos(i, j) << " should be empty and without owner" << endl;
          return false;
        }
        continue;
      }

      if (c.type != Corridor) {
        cerr << "error: cells should be either Corridor or Wall" << endl;
        return false;
      }

      int contents = (c.id != -1) + c.medicine + (c.weapon != -1);
      if (contents > 1) {
        cerr << "error: cell " << Pos(i, j) << " has more than one of unit/medicine/weapon" << endl;
        return false;
      }

      if (c.id != -1) {
        if (not unit_ok(c.id)) {
          cerr << "error: could not find unit identifier " << c.id << endl;
          return false;
        }
        const Unit& u = units[c.id];
        if (not u.alive or u.pos != Pos(i, j)) {
          cerr << "error: mismatch in the position of unit " << c.id << endl;
          return false;
        }
        if ((u.type == Beatrix or u.type == Warrior) and c.owner != u.player) {
          cerr << "error: cell " << Pos(i, j) << " with unit not owned by her player" << endl;
          return false;
        }
        ++ids_in_cells;
      }

      if (c.medicine) ++num_medicines_in_grid;

      if (c.weapon != -1) {
        if (not weapon_ok(c.weapon) or not player_ok(c.weapon_player)) {
          cerr << "error: wrong weapon at " << Pos(i, j) << endl;
          return false;
        }
        ++weapon_count[c.weapon_player][c.weapon];
      }
      else if (c.weapon_player != -1) {
        cerr << "error: cell without weapon with weapon player at " << Pos(i, j) << endl;
        return false;
      }

      if (c.owner != -1) {
        if (not player_ok(c.owner)) {
          cerr << "error: owner of a cell should be a number between 0 and " << npl - 1 << endl;
          return false;
        }
        ++tmp_nb_cells[c.owner];
      }
    }
  }

  if (ids_in_cells != num_alive) {
    cerr << "error: wrong number of units in the grid" << endl;
    return false;
  }

  if (nb_cells != tmp_nb_cells) {
    cerr << "error: nb_cells structure does not match the contents of the grid" << endl;
    return false;
  }

  if (num_medicines_in_grid != num_medicines()) {
    cerr << "error: wrong number of medicines in the grid" << endl;
    return false;
  }

  // Each weapon is either on the board or collected by its Beatrix, but not both.
  for (int pl = 0; pl < npl; ++pl)
    for (int w = 0; w < NUM_WEAPON_TYPES; ++w)
      if (weapon_count[pl][w] + units[pl].weapons[w] != 1) {
        cerr << "error: weapon " << WeaponType(w) << " of player " << pl << " is missing or repeated" << endl;
        return false;
      }

  return true;
}
