export const ASSETS = {
  // Placeholders for now, will be replaced with real paths
  // Note: In React Native, use require() for local assets or { uri: '...' } for remote
  logo: require("../assets/images/Logo.png"), // Placeholder
  icon: require("../assets/images/icon.png"),
  welcome1: require("../assets/images/welcome1.svg"),
  welcome2: require("../assets/images/welcome2.svg"),
  welcome3: require("../assets/images/welcome3.svg"),

  // Animations
  parent: require("../assets/animations/Parent.json"),
  teacher: require("../assets/animations/teacher.json"),
  boyStudyDesk: require("../assets/animations/boyStudyDesk.json"),
  girlWithLaptop: require("../assets/animations/girlWithLaptop.json"),
  onlineTutoring: require("../assets/animations/onlineTutoring.json"),
  onlineClassroom: require("../assets/animations/onlineClassroom.json"),
  schedulingCalenderWoman: require("../assets/animations/schedulingCalenderWoman.json"),
  community: require("../assets/animations/community.json"),
} as const;
