export const generateData = (maxLevel = 10) => {
  const mains = [
    "Fıkıh", "Kelâm", "Hadis", "Tefsir", "Kıraat",
    "Tasavvuf", "Matematik", "Hendese", "Astronomi", "Tıp",
    "Fizik", "Kimya", "Mantık", "Felsefe", "Tarih",
    "Coğrafya", "Sarf", "Nahiv", "Belâgat", "Dil"
  ];

  const data = {};
  mains.forEach(main => {
      data[main] = [];
      // Push in reverse order so pop() returns '1. Seviye' first
      for (let i = maxLevel; i >= 1; i--) {
          data[main].push(`${i}. Seviye`);
      }
  });
  return data;
};

// State management
export const state = {
  categories: generateData(),
  activeMainNodes: [],
  activeSubNodes: [],
  links: [],
  maxLinksPossible: 0,
};
