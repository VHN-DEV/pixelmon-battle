// The moves of engine patch 30-acted-moves (prelude.js) and what their users do in them. The ticks were read off each move as it runs:
// the blow or the burst falls while the user still acts. To add one: how long its user stands still, and when it hits, from a run of it.

/** Calls the attack down while it lands: a roar. */
const pbRoars = (until) => ({ after: [['Shoot', until]] });
/** Keeps its mind on it: an attack it steers, or a power it takes in. */
const pbFocuses = (until) => ({ after: [['Charge', until]] });
/** Sends it through the ground or the air, then calls it up under the foe. */
const pbFocusesThenRoars = (call, until) => ({ after: [['Charge', call], ['Shoot', until]] });

/** Pool id of the move → its plan (PbActedPlan, prelude.js). */
const PB_ACTED_MOVES = {
  // rocks and ice thrown up, coming down on the foe
  'metagrossA:Rock Slide': { opening: [['Charge', 44], ['Shoot', 144]] },
  'darmanitan:Rock Slide': pbRoars(50),
  'taurosAG:Rock Slide': pbRoars(62),
  'kingler:Rock Slide': pbRoars(50),
  'sudowoodo:Rock Slide': pbRoars(40),
  'excadrillM8I:Rock Slide': pbRoars(36),
  'aerodactylNew:Rock Slide': pbRoars(36),
  'donphan:Stone Edge': pbRoars(50),
  'rhyperiorL:Stone Edge': pbRoars(50),
  'virizion:Stone Edge': pbRoars(40),
  'terrakion:Stone Edge': pbRoars(30),
  'steelixD:Stone Edge': { opening: [['Charge', 30]] },
  'sandslashA:Icicle Crash': pbFocusesThenRoars(26, 76),
  'kingdraM8LA:Draco Meteor': pbRoars(140),
  'regidragoRG:Draco Meteor': pbRoars(103),
  'archaludon:Draco Meteor': pbRoars(60),

  // the ground: a crack runs to the foe and bursts under it, or the whole field shakes
  'torkoal:Earth Power': pbFocusesThenRoars(50, 105),
  'aurorusM8D:Earth Power': pbFocusesThenRoars(50, 105),
  'claydolM8ST:Earth Power': pbFocusesThenRoars(50, 105),
  'cradilyM8ST:Earth Power': pbFocusesThenRoars(50, 105),
  'sandyShocks:Earth Power': pbFocusesThenRoars(52, 98),
  'ironJugulis:Earth Power': pbFocusesThenRoars(40, 85),
  'hydrapple:Earth Power': pbFocusesThenRoars(26, 66),
  'nidokingPB43:Earth Power': pbRoars(40),
  'donphan:Earthquake': pbRoars(45),
  'meganium:Earthquake': pbRoars(40),
  'regirockRG:Earthquake': pbRoars(50),
  'krookodile:Earthquake': pbRoars(40),
  'pinsir:Earthquake': { opening: [['Charge', 66]] },
  'whiscash:Earthquake': pbFocusesThenRoars(40, 70),
  'golemAG:Magnitude': pbRoars(50),

  // waves
  'wailord:Surf': pbRoars(50),
  'kingdraD:Surf': pbRoars(46),
  'walreinH:Surf': pbFocuses(54),
  'seismitoadLV:Muddy Water': pbRoars(36),
  'slowbro:Surf': { after: [['Idle', 12], ['Charge', 42]] }, // (the wave comes from behind it)
  'simipour:Water Pledge': pbRoars(60),
  'tentacruelH:Sludge Wave': pbRoars(48),
  'rkGengar:Sludge Wave': pbRoars(48),
  'seismitoad:Sludge Wave': pbRoars(48),
  'ironMoth:Sludge Wave': pbRoars(44),
  'pbLugiaMoves:Chilling Water': pbRoars(34),

  // fire, lightning and beams
  'enteiAT:Sacred Fire': pbRoars(90),
  'ninetales:Fire Spin': pbRoars(28),
  'gardevoirM8D:Mystical Fire': pbFocusesThenRoars(30, 75),
  'sylveon:Mystical Fire': pbFocusesThenRoars(30, 75),
  'flutterMane:Mystical Fire': pbFocusesThenRoars(30, 75),
  'magnezoneD:Thunderbolt': pbRoars(50),
  'magnezoneD:Flash Cannon': { after: [['Idle', 8], ['Shoot', 50]] }, // (the beam leaves its head as it stands: aimed so, it hits as before)
  'duraludon:Thunderbolt': { opening: [['Charge', 39], ['Shoot', 66]] },
  'magnezoneD:Discharge': pbFocuses(45),
  'ironMoth:Discharge': pbRoars(36),
  'electrode:Discharge': { opening: [['Charge', 100]] },
  'porygon2:Thunder Wave': pbRoars(50),
  'tinkaton:Thunder Wave': pbRoars(36),
  'zapdosRG:Thunder Wave': pbRoars(32),
  'lanturn:Thunder Wave': { opening: [['Charge', 18]], after: [['Charge', 30]] },
  'electrode:Electro Ball': { opening: [['Charge', 36], ['Shoot', 60]] },
  'ninetalesA:Dark Pulse': pbRoars(36),
  'ninetalesAW1:Freeze-Dry': pbFocuses(34),
  'mukAG:Sludge Bomb': { opening: [['Charge', 26]] },
  'kingler:Bubble Beam': { opening: [['Charge', 18]], after: [['Idle', 20], ['Charge', 70]] }, // (then its claw snaps shut on the foe)
  'cinderace:Gunk Shot': { opening: [['Charge', 23]] },

  // the mind
  'exeggutor:Psychic': { opening: [['Charge', 21], ['Shoot', 98]] },
  'greninjaLC45:Extrasensory': pbFocuses(38),
  'scizorAG:Swift': pbFocuses(32),
  'magneton:Lock-On': pbFocuses(40),
  'gourgeistM8D:Will-O-Wisp': pbFocuses(54),
  'spiritombM8C:Will-O-Wisp': pbFocuses(54),
  'dusclops:Will-O-Wisp': pbFocuses(95),
  'ninetales:Confuse Ray': pbFocuses(42),
  'miloticM8C:Draining Kiss': pbFocuses(80),
  'dubwool:Zen Headbutt': { opening: [['Charge', 38]] },

  // blows and cries that began from a stand
  'crobat:Air Slash': { opening: [['Charge', 16]] },
  'gengar:Lick': { opening: [['Charge', 15]] },
  'sceptileEG53:Iron Tail': { opening: [['Charge', 20]] },
  'mukH:Fire Punch': { opening: [['Charge', 24], ['Shoot', 56]] },
  'mukH:Ice Punch': { opening: [['Charge', 24], ['Shoot', 56]] },
  'mukH:Thunder Punch': { opening: [['Charge', 24], ['Shoot', 56]] },
  'exploudNM:Boomburst': { opening: [['Charge', 18]] },
  'laprasM8I:Perish Song': { opening: [['Charge', 18]] },

  // what it does to itself
  'wailord:Amnesia': { opening: [['Charge', 121]] },
  'goodraA:Rain Dance': { opening: [['Charge', 40]], after: [['Shoot', 24]] },
  'togekissD:Follow Me': { opening: [['Twirl', 24], ['Charge', 114]] },
  'metagrossA:Agility': { opening: [['Charge', 14], ['Walk', 52]] }, // (a blur round the field)
  'weavile:Double Team': pbFocuses(104),
  'whiscash:Protect': { opening: [['Charge', 88]] },
  'claydolM8ST:Cosmic Power': pbFocuses(60),
  'chesnaughtM8N:Leech Seed': pbFocuses(53),
  'chesnaughtM8N:Drain Punch': pbFocuses(45),
  'machamp:Bulk Up': { opening: [['Charge', 95]] },
  'mawile:Swords Dance': { after: [['Twirl', 60], ['Charge', 82]] },
  'carnivine:Swords Dance': pbFocuses(45),
  'carnivine:Sleep Powder': { opening: [['Charge', 44]] },
  'regidragoRG:Dragon Dance': pbFocuses(60),
  'delphox:Nasty Plot': pbFocuses(50),
  'ribombee:Quiver Dance': { after: [['Twirl', 100]] }, // (it hovers; whoever cannot turns about)
};
