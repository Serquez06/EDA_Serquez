//////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////

#include "Player.hh"

void Player::reset (ifstream& is) {

  // Should read what Board::print_state() prints.
  // Should fill the same data structures as
  // Board::Board (istream& is, int seed), except for settings and names.
  // THESE DATA STRUCTURES MUST BE RESET: maps WITH clear(), etc.


  *(Action*)this = Action();

  units          .clear();
  player2warriors.clear();
  nb_cells       .clear();

  player2warriors = vector<set<int>>(num_players());
  nb_cells        = vector<int>(num_players(), 0);
  scr             = vector<int>(num_players(), 0);

  read_grid(is);

  string s;
  is >> s >> rnd;
  _my_assert(s == "round", "Expected 'round' while parsing.");
  _my_assert(rnd >= 0 and rnd < num_rounds(), "Round is not ok.");

  is >> s;
  _my_assert(s == "score", "Expected 'score' while parsing.");
  for (auto& x : scr) {
    is >> x;
    _my_assert(x >= 0, "Score cannot be negative.");
  }

  is >> s;
  _my_assert(s == "killed", "Expected 'killed' while parsing.");
  w_killed = vector<int>(num_players());
  for (auto& x : w_killed) {
    is >> x;
    _my_assert(x >= 0, "Number of killed warriors cannot be negative.");
  }

  is >> s >> bill_killer;
  _my_assert(s == "bill_killer", "Expected 'bill_killer' while parsing.");

  is >> s;
  _my_assert(s == "status", "Expected 'status' while parsing.");
  stats = vector<double>(num_players());
  for (auto& st : stats) {
    is >> st;
    _my_assert(st == -1 or (st >= 0 and st <= 1), "Status is not ok.");
  }

  _my_assert(ok(), "Invariants are not satisfied.");
}
