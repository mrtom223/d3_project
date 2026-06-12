const tooltip = d3.select("#tooltip");

const margin = {
  top: 35,
  right: 30,
  bottom: 80,
  left: 85
};
const roadUserColors = {
  "Car Driver": "#4E79A7",
  "Motorcyclist": "#F28E2B",
  "Pedal Cyclist": "#59A14F",
  "Car Passenger": "#E15759",
  "Pedestrian": "#B07AA1"
};

// Load both CSV files
Promise.all([
  d3.csv("data/annual_hospitalisations.csv"),
  d3.csv("data/road_user_2021.csv")
])
  .then(function ([annualData, roadUserData]) {

    // Convert annual CSV columns into numbers
    annualData.forEach(function (d) {
      d.Year = +d.Year;
      d.Hospitalisations = +d.Hospitalisations;
    });

    // Convert road-user CSV columns
    roadUserData.forEach(function (d) {
      d.RoadUser = d["Road User"];
      d.Hospitalisations = +d.Hospitalisations;
      d.Year = +d.Year;
    });

    // Sort annual data by year
    annualData.sort(function (a, b) {
      return a.Year - b.Year;
    });

    annualData.forEach(function(d, index) {
  if (index === 0) {
    d.Change = null;
  } else {
    const previous = annualData[index - 1].Hospitalisations;

    d.Change =
      ((d.Hospitalisations - previous) / previous) * 100;
  }
});

    // Sort road users from highest to lowest
    roadUserData.sort(function (a, b) {
      return b.Hospitalisations - a.Hospitalisations;
    });

    d3.select("#status").style("display", "none");

    updateMetrics(annualData);
updateLineStory(annualData);

setupLineControls(annualData);
setupRoadUserControls(roadUserData);
  })
  .catch(function (error) {
    console.error(error);

    d3.select("#status").text(
      "Error loading CSV files. Check the file names and data folder."
    );
  });


// Update the metric cards
function updateMetrics(data) {
  const firstYear = data[0];
  const latestYear = data[data.length - 1];

  const highestYear = d3.greatest(
    data,
    function (d) {
      return d.Hospitalisations;
    }
  );

  const percentageChange =
    ((latestYear.Hospitalisations - firstYear.Hospitalisations) /
      firstYear.Hospitalisations) *
    100;

  const averagePerDay =
    d3.mean(data, function (d) {
      return d.Hospitalisations;
    }) / 365;

  d3.select("#latestTotal")
    .text(d3.format(",")(latestYear.Hospitalisations));

  d3.select("#highestTotal")
    .text(d3.format(",")(highestYear.Hospitalisations));

  d3.select("#highestYear")
    .text("Highest annual total, in " + highestYear.Year);

  d3.select("#percentageChange")
    .text(d3.format("+.1f")(percentageChange) + "%");

  d3.select("#dailyAverage")
    .text("≈" + d3.format(".0f")(averagePerDay));
}

function updateLineStory(data, metric) {
  const first = data[0];
  const latest = data[data.length - 1];

  const highest = d3.greatest(
    data,
    function(d) {
      return d.Hospitalisations;
    }
  );

  const year2020 = data.find(function(d) {
    return d.Year === 2020;
  });

  const year2021 = data.find(function(d) {
    return d.Year === 2021;
  });

  if (metric === "total") {
    const overallChange =
      ((latest.Hospitalisations - first.Hospitalisations) /
        first.Hospitalisations) *
      100;

    d3.select("#lineStory").html(
      "<p><strong>Overall pattern:</strong> " +
      "Hospitalisations increased from " +
      d3.format(",")(first.Hospitalisations) +
      " in " +
      first.Year +
      " to " +
      d3.format(",")(latest.Hospitalisations) +
      " in " +
      latest.Year +
      ", representing an overall increase of " +
      d3.format(".1f")(overallChange) +
      "%.</p>" +

      "<p><strong>Important turning point:</strong> " +
      "The highest annual total was " +
      d3.format(",")(highest.Hospitalisations) +
      " in " +
      highest.Year +
      ". The total then decreased by " +
      Math.abs(year2020.Change).toFixed(1) +
      "% in 2020 before increasing by " +
      year2021.Change.toFixed(1) +
      "% in 2021.</p>" +

      "<p><strong>What this means:</strong> " +
      "The chart shows a generally increasing long-term trend, " +
      "although the pattern was not consistent every year. " +
      "The data describes changes but does not by itself explain their causes.</p>"
    );
  } else {
    const changeData = data.filter(function(d) {
      return d.Change !== null;
    });

    const largestIncrease = d3.greatest(
      changeData,
      function(d) {
        return d.Change;
      }
    );

    const largestDecrease = d3.least(
      changeData,
      function(d) {
        return d.Change;
      }
    );

    const positiveYears = changeData.filter(function(d) {
      return d.Change > 0;
    }).length;

    d3.select("#lineStory").html(
      "<p><strong>Overall pattern:</strong> " +
      "Hospitalisations increased in " +
      positiveYears +
      " of the " +
      changeData.length +
      " year-to-year comparisons.</p>" +

      "<p><strong>Largest movements:</strong> " +
      "The largest increase occurred in " +
      largestIncrease.Year +
      " at " +
      d3.format("+.1f")(largestIncrease.Change) +
      "%. The largest decrease occurred in " +
      largestDecrease.Year +
      " at " +
      d3.format(".1f")(largestDecrease.Change) +
      "%.</p>" +

      "<p><strong>How to read this view:</strong> " +
      "Values above zero indicate an increase from the previous year, " +
      "while values below zero indicate a decrease. This metric shows " +
      "the rate of change rather than the total number of hospitalisations.</p>"
    );
  }
}

function setupLineControls(data) {
  function updateLineView() {
    const selectedMetric =
      d3.select("#lineMetricSelect").property("value");

    drawLineChart(data, selectedMetric);
    updateLineStory(data, selectedMetric);
  }

  d3.select("#lineMetricSelect")
    .on("change", updateLineView);

  updateLineView();
}

// Draw annual line chart
function drawLineChart(data, metric) {
  const svg = d3.select("#lineChart");

  svg.selectAll("*").remove();

  const width = +svg.attr("width");
  const height = +svg.attr("height");

  const chartWidth =
    width - margin.left - margin.right;

  const chartHeight =
    height - margin.top - margin.bottom;

  const chart = svg
    .append("g")
    .attr(
      "transform",
      "translate(" +
        margin.left +
        "," +
        margin.top +
        ")"
    );

  const plottedData =
    metric === "change"
      ? data.filter(function (d) {
          return d.Change !== null;
        })
      : data;

  const valueAccessor = function (d) {
    if (metric === "change") {
      return d.Change;
    }

    return d.Hospitalisations;
  };

  const xScale = d3
    .scaleLinear()
    .domain(
      d3.extent(plottedData, function (d) {
        return d.Year;
      })
    )
    .range([0, chartWidth]);

  let yScale;

  if (metric === "change") {
    const minimumChange = d3.min(
      plottedData,
      function (d) {
        return d.Change;
      }
    );

    const maximumChange = d3.max(
      plottedData,
      function (d) {
        return d.Change;
      }
    );

    yScale = d3
      .scaleLinear()
      .domain([
        Math.min(minimumChange - 1, 0),
        Math.max(maximumChange + 1, 0)
      ])
      .nice()
      .range([chartHeight, 0]);
  } else {
    yScale = d3
      .scaleLinear()
      .domain([30000, 41000])
      .range([chartHeight, 0]);
  }

  const line = d3
    .line()
    .x(function (d) {
      return xScale(d.Year);
    })
    .y(function (d) {
      return yScale(valueAccessor(d));
    });

  if (metric === "change") {
    chart
      .append("line")
      .attr("x1", 0)
      .attr("x2", chartWidth)
      .attr("y1", yScale(0))
      .attr("y2", yScale(0))
      .attr("stroke", "#777")
      .attr("stroke-dasharray", "5,5");
  }

  chart
    .append("path")
    .datum(plottedData)
    .attr("class", "line")
    .attr("d", line);

  chart
    .selectAll(".dot")
    .data(plottedData)
    .enter()
    .append("circle")
    .attr("class", "dot")
    .attr("cx", function (d) {
      return xScale(d.Year);
    })
    .attr("cy", function (d) {
      return yScale(valueAccessor(d));
    })
    .attr("r", 5)
    .on("mouseover", function (event, d) {
      let tooltipContent;

      if (metric === "change") {
        tooltipContent =
          "<strong>Year:</strong> " +
          d.Year +
          "<br><strong>Year-on-year change:</strong> " +
          d3.format("+.1f")(d.Change) +
          "%" +
          "<br><strong>Hospitalisations:</strong> " +
          d3.format(",")(d.Hospitalisations);
      } else {
        tooltipContent =
          "<strong>Year:</strong> " +
          d.Year +
          "<br><strong>Hospitalisations:</strong> " +
          d3.format(",")(d.Hospitalisations);

        if (d.Change !== null) {
          tooltipContent +=
            "<br><strong>Change from previous year:</strong> " +
            d3.format("+.1f")(d.Change) +
            "%";
        }
      }

      tooltip
        .style("opacity", 1)
        .html(tooltipContent)
        .style("left", event.pageX + 12 + "px")
        .style("top", event.pageY - 25 + "px");
    })
    .on("mouseout", function () {
      tooltip.style("opacity", 0);
    });

  chart
    .append("g")
    .attr("class", "axis")
    .attr(
      "transform",
      "translate(0," +
        chartHeight +
        ")"
    )
    .call(
      d3
        .axisBottom(xScale)
        .ticks(plottedData.length)
        .tickFormat(d3.format("d"))
    );

  const yAxis = d3.axisLeft(yScale);

  if (metric === "change") {
    yAxis.tickFormat(function (d) {
      return d3.format("+.1f")(d) + "%";
    });
  } else {
    yAxis.tickFormat(d3.format(","));
  }

  chart
    .append("g")
    .attr("class", "axis")
    .call(yAxis);

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("x", chartWidth / 2)
    .attr("y", chartHeight + 55)
    .attr("text-anchor", "middle")
    .text("Year");

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -chartHeight / 2)
    .attr("y", -60)
    .attr("text-anchor", "middle")
    .text(
      metric === "change"
        ? "Year-on-year change (%)"
        : "Hospitalisations"
    );

  d3.select("#lineChartTitle").text(
    metric === "change"
      ? "Year-on-Year Change in Road Crash Hospitalisations"
      : "National Hospitalisation Trend from 2011 to 2021"
  );

  d3.select("#lineQuestion").html(
  metric === "change"
    ? "<strong>Question:</strong> In which years did road crash hospitalisations increase or decrease most compared with the previous year?"
    : "<strong>Question:</strong> How did annual road crash hospitalisations change between 2011 and 2021?"
);

  d3.select("#lineAxisNote").text(
    metric === "change"
      ? "Positive values show an increase from the previous year. Negative values show a decrease."
      : "Note: The vertical axis begins at 30,000 to make annual changes easier to see."
  );
}


function setupRoadUserControls(data) {
  const categorySelect = d3.select("#categorySelect");

  // Automatically add each road-user category to the dropdown
  categorySelect
    .selectAll("option.road-user-option")
    .data(data)
    .enter()
    .append("option")
    .attr("class", "road-user-option")
    .attr("value", function(d) {
      return d.RoadUser;
    })
    .text(function(d) {
      return d.RoadUser;
    });

  function updateRoadUserView() {
    const selectedMetric =
      d3.select("#metricSelect").property("value");

    const selectedCategory =
      d3.select("#categorySelect").property("value");

    drawBarChart(
      data,
      selectedMetric,
      selectedCategory
    );

    updateRoadUserStory(
      data,
      selectedMetric,
      selectedCategory
    );
  }

  
  d3.select("#metricSelect")
    .on("change", updateRoadUserView);

  d3.select("#categorySelect")
    .on("change", updateRoadUserView);

  // Display the chart for the first time
  updateRoadUserView();
}
function updateRoadUserStory(data, metric, selectedCategory) {
  const rankedData = [...data].sort(function(a, b) {
    return b.Hospitalisations - a.Hospitalisations;
  });

  const highest = rankedData[0];
  const secondHighest = rankedData[1];
  const lowest = rankedData[rankedData.length - 1];

  const selectedGroupTotal = d3.sum(
    rankedData,
    function(d) {
      return d.Hospitalisations;
    }
  );

  if (selectedCategory === "All") {
    const highestShare =
      (highest.Hospitalisations / selectedGroupTotal) * 100;

    const differenceFromSecond =
      highest.Hospitalisations -
      secondHighest.Hospitalisations;

    if (metric === "total") {
      d3.select("#barStory").html(
        "<p><strong>Main finding:</strong> " +
        highest.RoadUser +
        " recorded the highest total among the five selected groups, with " +
        d3.format(",")(highest.Hospitalisations) +
        " hospitalisations in 2021.</p>" +

        "<p><strong>Comparison:</strong> " +
        "This was " +
        d3.format(",")(differenceFromSecond) +
        " more than " +
        secondHighest.RoadUser +
        ", the second-highest group. " +
        highest.RoadUser +
        " represented approximately " +
        highestShare.toFixed(1) +
        "% of hospitalisations across the five selected groups.</p>" +

        "<p><strong>Lowest selected group:</strong> " +
        lowest.RoadUser +
        " recorded " +
        d3.format(",")(lowest.Hospitalisations) +
        " hospitalisations. The comparison shows substantial differences " +
        "between road user groups in 2021.</p>"
      );
    } else {
      const highestDaily =
        highest.Hospitalisations / 365;

      const secondDaily =
        secondHighest.Hospitalisations / 365;

      d3.select("#barStory").html(
        "<p><strong>Main finding:</strong> " +
        highest.RoadUser +
        " averaged approximately " +
        highestDaily.toFixed(1) +
        " hospitalisations per day in 2021.</p>" +

        "<p><strong>Comparison:</strong> " +
        secondHighest.RoadUser +
        " averaged approximately " +
        secondDaily.toFixed(1) +
        " hospitalisations per day. The ranking remains the same because " +
        "the daily metric is calculated from each group's annual total.</p>" +

        "<p><strong>Interpretation:</strong> " +
        "The daily average communicates the scale in a more immediate form, " +
        "while the annual total remains the original recorded measurement.</p>"
      );
    }

    return;
  }

  const selectedData = rankedData.find(function(d) {
    return d.RoadUser === selectedCategory;
  });

  const rank =
    rankedData.findIndex(function(d) {
      return d.RoadUser === selectedCategory;
    }) + 1;

  const selectedShare =
    (selectedData.Hospitalisations / selectedGroupTotal) * 100;

  const dailyAverage =
    selectedData.Hospitalisations / 365;

  if (metric === "total") {
    d3.select("#barStory").html(
      "<p><strong>Selected group:</strong> " +
      selectedData.RoadUser +
      " recorded " +
      d3.format(",")(selectedData.Hospitalisations) +
      " hospitalisations in 2021.</p>" +

      "<p><strong>Position:</strong> " +
      "It ranked " +
      rank +
      " out of the five selected road user groups and represented approximately " +
      selectedShare.toFixed(1) +
      "% of their combined hospitalisations.</p>" +

      "<p><strong>Daily context:</strong> " +
      "This total was equivalent to approximately " +
      dailyAverage.toFixed(1) +
      " hospitalisations per day.</p>"
    );
  } else {
    d3.select("#barStory").html(
      "<p><strong>Selected group:</strong> " +
      selectedData.RoadUser +
      " averaged approximately " +
      dailyAverage.toFixed(1) +
      " hospitalisations per day in 2021.</p>" +

      "<p><strong>Position:</strong> " +
      "It ranked " +
      rank +
      " out of the five selected groups, based on its annual total of " +
      d3.format(",")(selectedData.Hospitalisations) +
      " hospitalisations.</p>" +

      "<p><strong>Interpretation:</strong> " +
      "The daily value is calculated by dividing the annual total by 365; " +
      "it is not a separately collected daily dataset.</p>"
    );
  }
}

// Draw road-user bar chart
function drawBarChart(data, metric, selectedCategory) {
  const svg = d3.select("#barChart");

  svg.selectAll("*").remove();

  const width = +svg.attr("width");
  const height = +svg.attr("height");

  const chartWidth =
    width - margin.left - margin.right;

  const chartHeight =
    height - margin.top - margin.bottom;

  const chart = svg
    .append("g")
    .attr(
      "transform",
      "translate(" +
        margin.left +
        "," +
        margin.top +
        ")"
    );

  // Choose which measurement is displayed
  const metricAccessor = function(d) {
    if (metric === "daily") {
      return d.Hospitalisations / 365;
    }

    return d.Hospitalisations;
  };

  const xScale = d3
    .scaleBand()
    .domain(
      data.map(function(d) {
        return d.RoadUser;
      })
    )
    .range([0, chartWidth])
    .padding(0.2);

  const yScale = d3
    .scaleLinear()
    .domain([
      0,
      d3.max(data, metricAccessor)
    ])
    .nice()
    .range([chartHeight, 0]);

  chart
    .selectAll(".bar")
    .data(data)
    .enter()
    .append("rect")
    .attr("class", function(d) {
      if (
        selectedCategory === "All" ||
        selectedCategory === d.RoadUser
      ) {
        return "bar active";
      }

      return "bar muted";
    })

    .attr("fill", function(d) {
  return roadUserColors[d.RoadUser];
})
    .attr("x", function(d) {
      return xScale(d.RoadUser);
    })
    .attr("y", function(d) {
      return yScale(metricAccessor(d));
    })
    .attr("width", xScale.bandwidth())
    .attr("height", function(d) {
      return (
        chartHeight -
        yScale(metricAccessor(d))
      );
    })
    .on("mouseover", function(event, d) {
      const dailyAverage =
        d.Hospitalisations / 365;

      tooltip
        .style("opacity", 1)
        .html(
          "<strong>Road user:</strong> " +
          d.RoadUser +
          "<br><strong>Total hospitalisations:</strong> " +
          d3.format(",")(d.Hospitalisations) +
          "<br><strong>Average per day:</strong> " +
          d3.format(".1f")(dailyAverage) +
          "<br><strong>Year:</strong> " +
          d.Year
        )
        .style(
          "left",
          event.pageX + 12 + "px"
        )
        .style(
          "top",
          event.pageY - 25 + "px"
        );
    })
    .on("mouseout", function() {
      tooltip.style("opacity", 0);
    });

  // Display a label above each bar
  chart
    .selectAll(".bar-label")
    .data(data)
    .enter()
    .append("text")
    .attr("class", "bar-label")
    .attr("x", function(d) {
      return (
        xScale(d.RoadUser) +
        xScale.bandwidth() / 2
      );
    })
    .attr("y", function(d) {
      return yScale(metricAccessor(d)) - 8;
    })
    .attr("text-anchor", "middle")
    .text(function(d) {
      if (metric === "daily") {
        return d3.format(".1f")(
          metricAccessor(d)
        );
      }

      return d3.format(",")(
        metricAccessor(d)
      );
    });

  chart
    .append("g")
    .attr("class", "axis")
    .attr(
      "transform",
      "translate(0," +
        chartHeight +
        ")"
    )
    .call(d3.axisBottom(xScale));

  chart
    .append("g")
    .attr("class", "axis")
    .call(
      d3
        .axisLeft(yScale)
        .tickFormat(
          metric === "daily"
            ? d3.format(".0f")
            : d3.format(",")
        )
    );

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("x", chartWidth / 2)
    .attr("y", chartHeight + 60)
    .attr("text-anchor", "middle")
    .text("Road User Group");

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -chartHeight / 2)
    .attr("y", -60)
    .attr("text-anchor", "middle")
    .text(
      metric === "daily"
        ? "Average hospitalisations per day"
        : "Hospitalisations"
    );

  d3.select("#barChartTitle").text(
    metric === "daily"
      ? "Average Daily Hospitalisations by Road User Group in 2021"
      : "Hospitalisations by Road User Group in 2021"
  );

  d3.select("#barQuestion").html(
  metric === "daily"
    ? "<strong>Question:</strong> Which of the five selected road user groups had the highest average number of hospitalisations per day in 2021?"
    : "<strong>Question:</strong> Which of the five selected road user groups recorded the highest total number of hospitalisations in 2021?"
);
}