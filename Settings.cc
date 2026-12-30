#include "Settings.hh"


// Reads a setting named 'name' into 'x' and checks that x >= min_value.
static void read_setting (istream& is, const string& name, int& x, int min_value) {
  string s;
  is >> s >> x;
  _my_assert(s == name, "Expected '" + name + "' while parsing.");
  _my_assert(x >= min_value, name + " has a wrong value.");
}


Settings Settings::read_settings (istream& is) {
  Settings r;
  string s, v;

  // Version, compared part by part.
  istringstream vs(version());
  while (!vs.eof()) {
    is >> s;
    vs >> v;
    assert(s == v);
  };

  read_setting(is, "NUM_PLAYERS",                 r.NUM_PLAYERS,                 4);
  _my_assert(r.NUM_PLAYERS == 4, "NUM_PLAYERS should be 4.");
  read_setting(is, "NUM_ROUNDS",                  r.NUM_ROUNDS,                  1);
  read_setting(is, "BOARD_ROWS",                  r.BOARD_ROWS,                  60);
  _my_assert(r.BOARD_ROWS == 60, "BOARD_ROWS should be 60.");
  read_setting(is, "BOARD_COLS",                  r.BOARD_COLS,                  60);
  _my_assert(r.BOARD_COLS == 60, "BOARD_COLS should be 60.");
  read_setting(is, "NUM_INI_WARRIORS_PER_PLAYER", r.NUM_INI_WARRIORS_PER_PLAYER, 1);
  read_setting(is, "NUM_MEDICINES",               r.NUM_MEDICINES,               0);
  read_setting(is, "MAX_LIFE",                    r.MAX_LIFE,                    1);
  read_setting(is, "MEDICINE_LIFE",               r.MEDICINE_LIFE,               0);
  read_setting(is, "DAMAGE_NO_WEAPON",            r.DAMAGE_NO_WEAPON,            0);
  read_setting(is, "DAMAGE_BEATRIX_COMBAT",       r.DAMAGE_BEATRIX_COMBAT,       0);
  read_setting(is, "DAMAGE_BILL",                 r.DAMAGE_BILL,                 0);
  read_setting(is, "ROUNDS_TO_REVIVE",            r.ROUNDS_TO_REVIVE,            1);
  read_setting(is, "VILLAINS_MOVE_PERIOD",        r.VILLAINS_MOVE_PERIOD,        1);
  read_setting(is, "POINTS_FOR_KILLING_WARRIOR",  r.POINTS_FOR_KILLING_WARRIOR,  0);
  read_setting(is, "POINTS_FOR_KILLING_ENEMY",    r.POINTS_FOR_KILLING_ENEMY,    0);
  read_setting(is, "POINTS_FOR_KILLING_BILL",     r.POINTS_FOR_KILLING_BILL,     0);
  read_setting(is, "POINTS_PER_OWNED_CELL",       r.POINTS_PER_OWNED_CELL,       0);

  return r;
}
