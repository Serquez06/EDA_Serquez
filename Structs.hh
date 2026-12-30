#ifndef Structs_hh
#define Structs_hh


#include "Utils.hh"


/**
 * Contains the Dir enumeration,
 * the Pos struct,
 * the CellType enumeration, the Cell struct,
 * the WeaponType enumeration,
 * the UnitType enumeration, the Unit struct,
 * and some useful little functions.
 */


/**
 * Enum to encode directions. Units cannot move diagonally.
 */
enum Dir {
  Down, Right, Up, Left
};

inline ostream& operator << (ostream& out, Dir d) {
  switch (d) {
  case Down:   out << "Down";  break;
  case Right:  out << "Right"; break;
  case Up:     out << "Up";    break;
  case Left:   out << "Left";  break;
  default:     out << int(d);  break;
  }
  return out;
}


/**
 * Simple struct to handle positions.
 */
struct Pos {

  int i, j;

  /**
   * Default constructor (0, 0).
   */
  Pos ();

  /**
   * Constructor with all defining fields.
   */
  Pos (int i, int j);

  /**
   * Print operator.
   */
  friend ostream& operator<< (ostream& os, const Pos& p);

  /**
   * Comparison operator.
   */
  friend bool operator== (const Pos& a, const Pos& b);

  /**
   * Comparison operator.
   */
  friend bool operator!= (const Pos& a, const Pos& b);

  /**
   * Comparison operator, mostly needed for sorting.
   */
  friend bool operator< (const Pos& a, const Pos& b);

  /**
   * Increment operator: moves a position according to a direction.
   */
  Pos& operator+= (Dir d);

  /**
   * Addition operator: Returns a position by adding a direction.
   */
  Pos operator+ (Dir d) const;

  /**
   * Increment operator: moves a position according to another position.
   */
  Pos& operator+= (Pos p);

  /**
   * Addition operator: Returns a position by adding another position.
   */
  Pos operator+ (Pos p) const;
};


/**
 * Defines kinds of cells.
 */
enum CellType {
  Corridor,
  Wall
};


inline ostream& operator << (ostream& out, CellType c) {
  switch (c) {
  case Corridor: out << "Corridor"; break;
  case Wall:     out << "Wall";     break;
  default:       out << int(c);     break;
  }
  return out;
}


/**
 * Defines the kinds of weapons. Each weapon allows to attack one enemy:
 * Katana -> ORen, Knife -> Vernita, Snake -> Budd, Spoon -> Elle, Book -> Bill.
 */
enum WeaponType {
  Katana,
  Knife,
  Snake,
  Spoon,
  Book
};

const int NUM_WEAPON_TYPES = 5;


inline ostream& operator << (ostream& out, WeaponType w) {
  switch (w) {
  case Katana: out << "Katana"; break;
  case Knife:  out << "Knife";  break;
  case Snake:  out << "Snake";  break;
  case Spoon:  out << "Spoon";  break;
  case Book:   out << "Book";   break;
  default:     out << int(w);   break;
  }
  return out;
}


/**
 * Describes a cell on the board, and its contents.
 * A cell contains at most one of: a unit, a medicine or a weapon.
 */
struct Cell {

  CellType  type;           // The kind of cell (Corridor or Wall).
  int       owner;          // The player that owns it, otherwise -1.
  int       id;             // The id of a unit if present, or -1 otherwise.
  bool      medicine;       // Whether it contains a medicine.
  int       weapon;         // The WeaponType of the weapon if present, or -1 otherwise.
  int       weapon_player;  // The player the weapon is assigned to, or -1 if no weapon.

  /**
   * Default constructor (Corridor, -1, -1, false, -1, -1).
   */
  Cell ();

  /**
   * Constructor with all defining fields.
   */
  Cell (CellType t, int o, int i, bool m, int w, int wp);

  /**
   * Returns whether the cell is a corridor with no unit, no medicine and no weapon.
   */
  bool is_empty () const;
};


/**
 * Defines the type of the unit.
 */
enum UnitType {
  Beatrix,
  Warrior,
  ORen,
  Vernita,
  Budd,
  Elle,
  Bill
};

const int NUM_ENEMY_TYPES = 4; // ORen, Vernita, Budd, Elle


inline ostream& operator << (ostream& out, UnitType t) {
  switch (t) {
  case Beatrix: out << "Beatrix"; break;
  case Warrior: out << "Warrior"; break;
  case ORen:    out << "ORen";    break;
  case Vernita: out << "Vernita"; break;
  case Budd:    out << "Budd";    break;
  case Elle:    out << "Elle";    break;
  case Bill:    out << "Bill";    break;
  default:      out << int(t);    break;
  }
  return out;
}


/**
 * Returns whether t is one of the four enemies assigned to a player
 * (ORen, Vernita, Budd or Elle).
 */
inline bool is_enemy (UnitType t) {
  return t == ORen or t == Vernita or t == Budd or t == Elle;
}


/**
 * Returns the weapon needed to attack the enemy t (ORen, Vernita, Budd, Elle or Bill).
 */
inline WeaponType weapon_for (UnitType t) {
  switch (t) {
  case ORen:    return Katana;
  case Vernita: return Knife;
  case Budd:    return Snake;
  case Elle:    return Spoon;
  default:      return Book;
  }
}


/**
 * Describes a unit on the board and its properties.
 */
struct Unit {

  UnitType     type;              // The type of unit.
  int          id;                // The unique id of this unit during the game.
  int          player;            // The player that owns this unit (Beatrix, Warrior)
                                  // or the player it is assigned to (ORen, Vernita, Budd, Elle).
                                  // -1 for Bill.
  Pos          pos;               // The position on the board. (-1, -1) if not alive.
  bool         alive;             // Whether the unit is on the board.
                                  // Warriors are always alive at the beginning of a round.

  // The following fields only make sense for Beatrix.
  int          life;              // Life points.
  int          rounds_to_revive;  // If not alive, number of rounds (including the current one)
                                  // that she will still be absent. 0 if alive.
  vector<bool> weapons;           // weapons[w] tells whether she has collected weapon w (size 5).
  vector<bool> enemies_killed;    // enemies_killed[t - ORen] tells whether she has killed enemy t (size 4).
  // Do not use these two vectors directly: use instead the more convenient
  // functions has_weapon, has_killed_enemy and has_killed_all_enemies below.

  /**
   * Default constructor (Beatrix, -1, -1, (-1, -1), false, 0, 0, no weapons, no enemies killed).
   */
  Unit ();

  /**
   * Constructor with all defining fields.
   */
  Unit (UnitType t, int i, int pl, Pos p, bool a, int l, int r,
        const vector<bool>& w, const vector<bool>& e);

  /**
   * For a Beatrix, returns whether she has collected the weapon w.
   */
  bool has_weapon (WeaponType w) const;

  /**
   * For a Beatrix, returns whether she has killed the enemy t, which must be
   * ORen, Vernita, Budd or Elle. It cannot be used for Bill: if t is Bill
   * (or any other type), it returns false.
   */
  bool has_killed_enemy (UnitType t) const;

  /**
   * For a Beatrix, returns whether she has killed the four enemies (ORen, Vernita, Budd and Elle).
   */
  bool has_killed_all_enemies () const;
};


//////// STUDENTS DO NOT NEED TO READ BELOW THIS LINE ////////


/**
 * Enum to encode commands.
 */
enum CommandType {
  Move
};


inline ostream& operator << (ostream& out, CommandType c) {
  switch (c) {
  case Move: out << "Move"; break;
  default:   out << int(c); break;
  }
  return out;
}


inline bool dir_ok (Dir dir) {
  return dir >= Down and dir <= Left;
}

inline bool weapon_ok (int w) {
  return w >= Katana and w <= Book;
}

inline Pos::Pos (            ) : i(0), j(0) { }
inline Pos::Pos (int i, int j) : i(i), j(j) { }

inline ostream& operator<< (ostream& os, const Pos& p) {
  return os << "(" << p.i << ", " << p.j << ")";
}

inline bool operator== (const Pos& a, const Pos& b) {
  return a.i == b.i and a.j == b.j;
}

inline bool operator!= (const Pos& a, const Pos& b) {
  return not (a == b);
}

inline bool operator< (const Pos& a, const Pos& b) {
  if (a.i != b.i) return a.i < b.i;
  return a.j < b.j;
}

inline Pos& Pos::operator+= (Dir d) {
  switch (d) {
  case Down:  ++i; break;
  case Right: ++j; break;
  case Up:    --i; break;
  case Left:  --j; break;
  default: ; // do nothing
  }
  return *this;
}

inline Pos Pos::operator+ (Dir d) const {
  Pos p = *this;
  p += d;
  return p;
}

inline Pos& Pos::operator+= (Pos p) {
  this->i += p.i;
  this->j += p.j;
  return *this;
}

inline Pos Pos::operator+ (Pos p) const {
  Pos p2 = *this;
  p2 += p;
  return p2;
}


inline Cell::Cell () :
  type(Corridor), owner(-1), id(-1), medicine(false), weapon(-1), weapon_player(-1) { }

inline Cell::Cell (CellType t, int o, int i, bool m, int w, int wp) :
  type(t), owner(o), id(i), medicine(m), weapon(w), weapon_player(wp) { }

inline bool Cell::is_empty () const {
  return
    type == Corridor and
    id == -1 and
    not medicine and
    weapon == -1;
}

inline bool command_type_ok (CommandType c_type) {
  return c_type == Move;
}


/**
 * Conversion from command type to char.
 */
inline char CommandType2char (int t) {
  switch (t) {
  case Move: return 'm';
  default:   return '_';
  }
}


/**
 * Conversion from char to command type.
 */
inline int char2CommandType (char c) {
  switch (c) {
  case 'm': return Move;
  }
  return -1; // Can't abort: if data were corrupted, master would fail.
}


/**
 * Conversion from direction to char.
 */
inline char Dir2char (int d) {
  switch (d) {
  case Down:  return 'd';
  case Right: return 'r';
  case Up:    return 'u';
  case Left:  return 'l';
  default:    return '_';
  }
}


/**
 * Conversion from char to direction.
 */
inline int char2Dir (char c) {
  switch (c) {
  case 'd': return Down;
  case 'r': return Right;
  case 'u': return Up;
  case 'l': return Left;
  }
  return -1; // Can't abort: if data is corrupted, master will fail.
}


/**
 * Conversion from unit type to char.
 */
inline char UnitType2char (int t) {
  switch (t) {
  case Beatrix: return 'b';
  case Warrior: return 'w';
  case ORen:    return 'o';
  case Vernita: return 'v';
  case Budd:    return 'u';
  case Elle:    return 'e';
  case Bill:    return 'k';
  default:      return '_';
  }
}


/**
 * Conversion from char to unit type.
 */
inline int char2UnitType (char c) {
  switch (c) {
  case 'b': return Beatrix;
  case 'w': return Warrior;
  case 'o': return ORen;
  case 'v': return Vernita;
  case 'u': return Budd;
  case 'e': return Elle;
  case 'k': return Bill;
  }
  return -1; // Can't abort: if data is corrupted, master will fail.
}


/**
 * Conversion from a vector of bools to a string of 0s and 1s, and back.
 */
inline string bools2string (const vector<bool>& v) {
  string s;
  for (bool b : v) s += (b ? '1' : '0');
  return s;
}

inline vector<bool> string2bools (const string& s) {
  vector<bool> v;
  for (char c : s) v.push_back(c == '1');
  return v;
}


inline Unit::Unit ()
  : type(Beatrix), id(-1), player(-1), pos(-1, -1), alive(false), life(0), rounds_to_revive(0),
    weapons(NUM_WEAPON_TYPES, false), enemies_killed(NUM_ENEMY_TYPES, false) { }

inline Unit::Unit (UnitType t, int i, int pl, Pos p, bool a, int l, int r,
                   const vector<bool>& w, const vector<bool>& e)
  : type(t), id(i), player(pl), pos(p), alive(a), life(l), rounds_to_revive(r),
    weapons(w), enemies_killed(e) { }

inline bool Unit::has_weapon (WeaponType w) const {
  if (type != Beatrix or not weapon_ok(w)) return false;
  return weapons[w];
}

inline bool Unit::has_killed_enemy (UnitType t) const {
  if (type != Beatrix or not is_enemy(t)) return false;
  return enemies_killed[t - ORen];
}

inline bool Unit::has_killed_all_enemies () const {
  if (type != Beatrix) return false;
  for (bool b : enemies_killed)
    if (not b) return false;
  return true;
}


#endif
