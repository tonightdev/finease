import type { LucideIcon } from "lucide-react";
import {
  Baby,
  Banknote,
  Bike,
  BookOpen,
  Briefcase,
  Car,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Fuel,
  Gem,
  Gift,
  GraduationCap,
  HandHeart,
  Heart,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  PawPrint,
  PiggyBank,
  Plane,
  ReceiptText,
  Shield,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  TrainFront,
  Utensils,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";

interface ItemIcon {
  /** Saved with the category or goal, so never change one that exists. */
  id: string;
  label: string;
  icon: LucideIcon;
  /** Names that suggest this icon. The first match in the list wins. */
  words?: RegExp;
}

/** The icons a category or goal can have. */
export const ITEM_ICONS: ItemIcon[] = [
  {
    id: "salary",
    label: "Salary",
    icon: Banknote,
    words: /\b(salary|wages?|payday|paycheck|bonus|pension|stipend)\b/,
  },
  {
    id: "work",
    label: "Work",
    icon: Briefcase,
    words: /\b(work|job|business|office|freelanc\w*|consult\w*)\b/,
  },
  {
    id: "invest",
    label: "Investing",
    icon: TrendingUp,
    words:
      /\b(invest\w*|sips?|stocks?|shares?|equity|mutual|mf|elss|nps|ppf|epf|dividends?|crypto|fire|retire\w*)\b/,
  },
  {
    id: "shield",
    label: "Insurance",
    icon: Shield,
    words: /\b(insurance|policy|lic|premium|emergency|safety)\b/,
  },
  {
    id: "bank",
    label: "Loan or bank",
    icon: Landmark,
    words: /\b(loans?|emis?|bank|tax\w*|interest|debts?|fd|rd)\b/,
  },
  {
    id: "card",
    label: "Card",
    icon: CreditCard,
    words: /\b(credit|cards?)\b/,
  },
  {
    id: "wedding",
    label: "Love",
    icon: Heart,
    words: /\b(wedding|marriage|shaadi|love|date|anniversary)\b/,
  },
  {
    id: "education",
    label: "Education",
    icon: GraduationCap,
    words:
      /\b(education|school|college|university|tuition|course\w*|degree|study|studies|fees?)\b/,
  },
  {
    id: "baby",
    label: "Children",
    icon: Baby,
    words: /\b(baby|child\w*|kids?|daughter|son|daycare)\b/,
  },
  {
    id: "health",
    label: "Health",
    icon: HeartPulse,
    words: /\b(health\w*|medic\w*|doctors?|hospital|pharmacy|dental|dentist)\b/,
  },
  {
    id: "fitness",
    label: "Fitness",
    icon: Dumbbell,
    words: /\b(gym|fitness|yoga|sports?|cricket)\b/,
  },
  {
    id: "travel",
    label: "Travel",
    icon: Plane,
    words:
      /\b(travel\w*|trips?|vacations?|holidays?|flights?|tour|honeymoon|abroad)\b/,
  },
  {
    id: "fuel",
    label: "Fuel",
    icon: Fuel,
    words: /\b(fuel|petrol|diesel|gas station|cng)\b/,
  },
  {
    id: "bike",
    label: "Bike",
    icon: Bike,
    words: /\b(bikes?|scooters?|scooty|cycle|bicycle|motorcycle)\b/,
  },
  {
    id: "car",
    label: "Car",
    icon: Car,
    words: /\b(cars?|vehicles?|taxi|cabs?|uber|ola|parking)\b/,
  },
  {
    id: "transport",
    label: "Transport",
    icon: TrainFront,
    words: /\b(transport\w*|commut\w*|trains?|metro|bus|auto)\b/,
  },
  {
    id: "internet",
    label: "Internet",
    icon: Wifi,
    words: /\b(internet|wifi|wi-fi|broadband|subscriptions?|netflix|ott)\b/,
  },
  {
    id: "phone",
    label: "Phone",
    icon: Smartphone,
    words: /\b(phones?|mobiles?|iphone|recharge)\b/,
  },
  {
    id: "power",
    label: "Power",
    icon: Zap,
    words: /\b(electric\w*|power|light bill|utilit\w*|gas|water)\b/,
  },
  {
    id: "repair",
    label: "Repairs",
    icon: Wrench,
    words: /\b(repairs?|maintenance|service|servicing|renovat\w*)\b/,
  },
  {
    id: "furniture",
    label: "Furniture",
    icon: Sofa,
    words: /\b(furniture|interiors?|sofa|appliances?|decor)\b/,
  },
  {
    id: "home",
    label: "Home",
    icon: House,
    words: /\b(home|house\w*|rent\w*|flat|apartment|property|mortgage|villa)\b/,
  },
  {
    id: "groceries",
    label: "Groceries",
    icon: ShoppingBasket,
    words: /\b(grocer\w*|kirana|vegetables?|milk|supermarket|ration)\b/,
  },
  {
    id: "coffee",
    label: "Coffee",
    icon: Coffee,
    words: /\b(coffee|tea|chai|cafe|snacks?)\b/,
  },
  {
    id: "food",
    label: "Food",
    icon: Utensils,
    words: /\b(food|dining|dinner|lunch|eat\w*|restaurants?|swiggy|zomato)\b/,
  },
  {
    id: "fun",
    label: "Fun",
    icon: Clapperboard,
    words: /\b(fun|entertainment|movies?|cinema|games?|gaming|party|hobb\w*)\b/,
  },
  {
    id: "clothes",
    label: "Clothes",
    icon: Shirt,
    words: /\b(cloth\w*|fashion|shoes?|dress\w*)\b/,
  },
  {
    id: "beauty",
    label: "Self care",
    icon: Sparkles,
    words: /\b(beauty|salon|spa|hair\w*|grooming|personal|self)\b/,
  },
  {
    id: "jewellery",
    label: "Jewellery",
    icon: Gem,
    words: /\b(gold|silver|jewel\w*|diamonds?|ring)\b/,
  },
  {
    id: "gift",
    label: "Gifts",
    icon: Gift,
    words: /\b(gifts?|presents?|birthdays?|festivals?|diwali|christmas|eid)\b/,
  },
  {
    id: "giving",
    label: "Giving",
    icon: HandHeart,
    words: /\b(donat\w*|charity|giving|temple|family|parents?|mom|dad)\b/,
  },
  {
    id: "pet",
    label: "Pets",
    icon: PawPrint,
    words: /\b(pets?|dogs?|cats?|vet)\b/,
  },
  {
    id: "laptop",
    label: "Gadgets",
    icon: Laptop,
    words: /\b(laptops?|computers?|macbook|gadgets?|electronics?|camera)\b/,
  },
  {
    id: "books",
    label: "Books",
    icon: BookOpen,
    words: /\b(books?|reading|magazines?|newspaper)\b/,
  },
  { id: "shop", label: "Shop", icon: Store, words: /\b(shop|store)\b/ },
  {
    id: "shopping",
    label: "Shopping",
    icon: ShoppingBag,
    words: /\b(shopping|amazon|flipkart|purchases?)\b/,
  },
  {
    id: "bills",
    label: "Bills",
    icon: ReceiptText,
    words: /\b(bills?|expenses?|charges?)\b/,
  },
  {
    id: "savings",
    label: "Savings",
    icon: PiggyBank,
    words: /\b(sav\w*|deposits?|funds?|corpus)\b/,
  },
  { id: "target", label: "Target", icon: Target },
];

/** The icon that fits a name, or undefined when nothing fits. */
export function guessIcon(name: string): ItemIcon | undefined {
  const text = name.toLowerCase();
  return ITEM_ICONS.find((item) => item.words?.test(text));
}

/**
 * The icon someone chose; otherwise one that fits a name, tried in order;
 * otherwise the fallback.
 */
export function iconFor(
  chosen: string | undefined,
  names: (string | undefined)[],
  fallback: LucideIcon,
): LucideIcon {
  const saved = ITEM_ICONS.find((item) => item.id === chosen);
  if (saved) return saved.icon;
  for (const name of names) {
    const guess = name && guessIcon(name);
    if (guess) return guess.icon;
  }
  return fallback;
}
